
const fs = require("fs");
const path = require("path");
const { Readable } = require("stream");
const jwt = require("jsonwebtoken");
const db = require("../config/db");

// ========================================
// CREATE STREAM TICKET
// ========================================
const createStreamTicket = (req, res) => {
  try {
    const token = jwt.sign(
      {
        purpose: "video-stream",
        userId: req.user.id,
        videoId: Number(req.params.id)
      },
      process.env.JWT_SECRET,
      { expiresIn: "2h" }
    );

    return res.json({
      success: true,
      streamToken: token
    });
  } catch (error) {
    console.error("Stream ticket error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to prepare video stream."
    });
  }
};

// ========================================
// STREAM EXTERNAL VIDEOS
// ========================================
const streamExternalVideo = async (videoUrl, req, res) => {
  let controller;
  let timeout;
  let videoStream;

  let clientDisconnected = false;
  let requestTimedOut = false;

  try {
    const url = new URL(videoUrl);

    // Only allow the approved external video.
    if (
      url.protocol !== "https:" ||
      url.hostname !== "www.w3schools.com" ||
      url.pathname !== "/html/mov_bbb.mp4"
    ) {
      return res.status(403).json({
        success: false,
        message: "External video source is not allowed."
      });
    }

    const headers = {};

    if (req.headers.range) {
      headers.Range = req.headers.range;
    }

    controller = new AbortController();

    // Handle browser disconnects, including while fetch is pending.
    res.on("close", () => {
      if (!res.writableEnded) {
        clientDisconnected = true;

        if (timeout) {
          clearTimeout(timeout);
          timeout = null;
        }

        if (controller && !controller.signal.aborted) {
          controller.abort();
        }

        if (videoStream && !videoStream.destroyed) {
          videoStream.destroy();
        }
      }
    });

    // Timeout only while waiting for the external response.
    timeout = setTimeout(() => {
      requestTimedOut = true;
      controller.abort();
    }, 60000);

    const upstream = await fetch(url.toString(), {
      headers,
      redirect: "manual",
      signal: controller.signal
    });

    if (timeout) {
      clearTimeout(timeout);
      timeout = null;
    }

    // Browser may have disconnected while fetch was pending.
    if (clientDisconnected || res.destroyed) {
      if (upstream.body) {
        await upstream.body.cancel().catch(() => {});
      }

      return;
    }

    // Validate upstream status.
    if (upstream.status !== 200 && upstream.status !== 206) {
      if (upstream.body) {
        await upstream.body.cancel().catch(() => {});
      }

      return res.status(502).json({
        success: false,
        message: "Unable to retrieve the external video."
      });
    }

    if (!upstream.body) {
      return res.status(502).json({
        success: false,
        message: "External video stream is empty."
      });
    }

    // Set response headers.
    res.status(upstream.status);

    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");

    const contentLength = upstream.headers.get("content-length");
    const contentRange = upstream.headers.get("content-range");

    if (contentLength) {
      res.setHeader("Content-Length", contentLength);
    }

    if (contentRange) {
      res.setHeader("Content-Range", contentRange);
    }

    videoStream = Readable.fromWeb(upstream.body);

    // Handle errors from the upstream stream.
    videoStream.on("error", (error) => {
      // AbortError is expected when the browser disconnects.
      if (
        clientDisconnected ||
        error.name === "AbortError" ||
        controller.signal.aborted
      ) {
        return;
      }

      console.error("External video stream error:", error);

      if (!res.headersSent && !res.destroyed) {
        res.status(502).json({
          success: false,
          message: "External video stream failed."
        });
      } else if (!res.destroyed) {
        res.destroy();
      }
    });

    // Start streaming.
    videoStream.pipe(res);

  } catch (error) {
    if (timeout) {
      clearTimeout(timeout);
      timeout = null;
    }

    // Do not log normal browser cancellations as errors.
    if (
      clientDisconnected ||
      res.destroyed ||
      error.name === "AbortError"
    ) {
      if (requestTimedOut && !clientDisconnected && !res.destroyed) {
        console.error("External video request timed out.");

        if (!res.headersSent) {
          return res.status(504).json({
            success: false,
            message: "External video request timed out. Please try again."
          });
        }
      }

      return;
    }

    console.error("External video error:", error);

    if (videoStream && !videoStream.destroyed) {
      videoStream.destroy();
    }

    if (controller && !controller.signal.aborted) {
      controller.abort();
    }

    if (!res.headersSent && !res.destroyed) {
      return res.status(502).json({
        success: false,
        message: "Unable to stream external video. Please try again."
      });
    }

    if (!res.destroyed) {
      res.destroy();
    }
  }
};

// ========================================
// STREAM LOCAL VIDEOS WITH RANGE SUPPORT
// ========================================
const streamLocalVideo = (filePath, req, res) => {
  try {
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: "Video file not found on the server."
      });
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const extension = path.extname(filePath).toLowerCase();

    const contentTypes = {
      ".mp4": "video/mp4",
      ".webm": "video/webm",
      ".mov": "video/quicktime"
    };

    const contentType =
      contentTypes[extension] || "application/octet-stream";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");

    const range = req.headers.range;

    let fileStream;

    if (!range) {
      res.writeHead(200, {
        "Content-Length": fileSize
      });

      fileStream = fs.createReadStream(filePath);
    } else {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);

      if (!match || (!match[1] && !match[2])) {
        res.setHeader("Content-Range", `bytes */${fileSize}`);
        return res.status(416).end();
      }

      let start;
      let end;

      if (!match[1]) {
        const suffixLength = Number(match[2]);

        if (
          !Number.isSafeInteger(suffixLength) ||
          suffixLength <= 0
        ) {
          res.setHeader("Content-Range", `bytes */${fileSize}`);
          return res.status(416).end();
        }

        start = Math.max(fileSize - suffixLength, 0);
        end = fileSize - 1;
      } else {
        start = Number(match[1]);
        end = match[2] ? Number(match[2]) : fileSize - 1;
      }

      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start < 0 ||
        end < start ||
        start >= fileSize ||
        end >= fileSize
      ) {
        res.setHeader("Content-Range", `bytes */${fileSize}`);
        return res.status(416).end();
      }

      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Content-Length": end - start + 1,
        "Content-Type": contentType
      });

      fileStream = fs.createReadStream(filePath, {
        start,
        end
      });
    }

    // Handle local file errors.
    fileStream.on("error", (error) => {
      console.error("Local video stream error:", error);

      if (!res.headersSent && !res.destroyed) {
        res.status(500).json({
          success: false,
          message: "Unable to read video file."
        });
      } else if (!res.destroyed) {
        res.destroy();
      }
    });

    // Stop reading if the browser disconnects.
    res.on("close", () => {
      if (!res.writableEnded && !fileStream.destroyed) {
        fileStream.destroy();
      }
    });

    fileStream.pipe(res);

  } catch (error) {
    console.error("Local video streaming error:", error);

    if (!res.headersSent && !res.destroyed) {
      return res.status(500).json({
        success: false,
        message: "Unable to stream local video."
      });
    }

    if (!res.destroyed) {
      res.destroy();
    }
  }
};

// ========================================
// VERIFY TICKET AND STREAM VIDEO
// ========================================
const streamVideo = async (req, res) => {
  try {
    const videoId = Number(req.params.id);
    const token = req.query.token;

    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Video stream authorization is required."
      });
    }

    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({
        success: false,
        message: "Video stream authorization has expired. Reload the video."
      });
    }

    if (
      decoded.purpose !== "video-stream" ||
      Number(decoded.videoId) !== videoId
    ) {
      return res.status(403).json({
        success: false,
        message: "Invalid video stream authorization."
      });
    }

    const [videos] = await db.execute(
      `SELECT video_url
       FROM videos
       WHERE id = ? AND status = 'published'`,
      [videoId]
    );

    if (videos.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    const videoUrl = videos[0].video_url;

    // External video.
    if (/^https:\/\//i.test(videoUrl)) {
      return await streamExternalVideo(videoUrl, req, res);
    }

    // Local uploaded video.
    const filename = path.basename(videoUrl);
    const uploadDirectory = path.resolve(__dirname, "../../uploads");
    const filePath = path.join(uploadDirectory, filename);

    if (path.dirname(filePath) !== uploadDirectory) {
      return res.status(400).json({
        success: false,
        message: "Invalid video file path."
      });
    }

    return streamLocalVideo(filePath, req, res);

  } catch (error) {
    console.error("Video streaming error:", error);

    if (!res.headersSent && !res.destroyed) {
      return res.status(500).json({
        success: false,
        message: "Unable to stream this video."
      });
    }

    if (!res.destroyed) {
      res.destroy();
    }
  }
};

module.exports = {
  createStreamTicket,
  streamVideo
};
