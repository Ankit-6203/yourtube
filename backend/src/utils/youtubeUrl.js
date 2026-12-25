const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be"
]);

const extractYouTubeVideoId = (value) => {
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const url = new URL(value.trim());

    if (url.protocol !== "https:" || !YOUTUBE_HOSTS.has(url.hostname)) {
      return null;
    }

    let videoId = null;

    if (url.hostname === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0];
    } else if (url.pathname === "/watch") {
      videoId = url.searchParams.get("v");
    } else {
      const match = url.pathname.match(/^\/(?:shorts|live|embed)\/([A-Za-z0-9_-]{11})\/?$/);
      videoId = match?.[1] || null;
    }

    return /^[A-Za-z0-9_-]{11}$/.test(videoId || "")
      ? videoId
      : null;
  } catch {
    return null;
  }
};

const normalizeYouTubeUrl = (value) => {
  const videoId = extractYouTubeVideoId(value);
  return videoId
    ? `https://www.youtube.com/watch?v=${videoId}`
    : null;
};

module.exports = {
  extractYouTubeVideoId,
  normalizeYouTubeUrl
};
