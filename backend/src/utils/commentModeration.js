// Lightweight comment spam and unsafe-link checks.
// This is not a complete multilingual profanity classifier.

const blockedWords = [];

const moderateComment = (text) => {
  if (typeof text !== "string" || !text.trim()) {
    return {
      allowed: false,
      message: "Comment text is required."
    };
  }

  const normalizedText = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  const words = normalizedText.split(" ");

  if (words.some((word) => blockedWords.includes(word))) {
    return {
      allowed: false,
      message: "Your comment contains inappropriate language."
    };
  }

  // Reject unusually long runs of the same character.
  if (/([\s\S])\1{9,}/u.test(text)) {
    return {
      allowed: false,
      message: "Please avoid excessive repeated characters."
    };
  }

  const specialCharacters = (text.match(/[!@#$%^&*]/g) || []).length;

  if (specialCharacters > 15) {
    return {
      allowed: false,
      message: "Your comment contains too many special characters."
    };
  }

  // Block executable or data URL schemes.
  if (/\b(?:javascript|data|vbscript)\s*:/i.test(text)) {
    return {
      allowed: false,
      message: "This type of link is not allowed."
    };
  }

  // Count common web-link formats.
  const links = text.match(/(?:https?:\/\/|www\.)[^\s<>"']+/gi) || [];

  if (links.length > 2) {
    return {
      allowed: false,
      message: "Too many links are not allowed in one comment."
    };
  }

  // Avoid emoji flooding while allowing normal expressive comments.
  const emojis = text.match(/\p{Extended_Pictographic}/gu) || [];

  if (emojis.length > 20) {
    return {
      allowed: false,
      message: "Please avoid excessive emojis in one comment."
    };
  }

  const emojiCounts = new Map();

  for (const emoji of emojis) {
    const count = (emojiCounts.get(emoji) || 0) + 1;
    emojiCounts.set(emoji, count);

    if (count > 8) {
      return {
        allowed: false,
        message: "Please avoid repeatedly posting the same emoji."
      };
    }
  }

  return {
    allowed: true,
    message: "Comment passed basic moderation checks."
  };
};

module.exports = moderateComment;
