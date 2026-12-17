
const jwt = require("jsonwebtoken");

const verifyStreamToken = (req, res, next) => {
  try {
    const token = req.query.token;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Video streaming authorization required."
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const requestedVideoId = Number(req.params.id);

    if (
      decoded.purpose !== "video-stream" ||
      decoded.videoId !== requestedVideoId
    ) {
      return res.status(403).json({
        success: false,
        message: "Invalid video streaming authorization."
      });
    }

    req.streamUser = {
      id: decoded.userId
    };

    next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Streaming token is invalid or expired."
    });
  }
};

module.exports = verifyStreamToken;
