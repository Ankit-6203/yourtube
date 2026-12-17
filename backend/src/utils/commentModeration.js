
const blockedWords = [
  "badword1",
  "badword2",
  "abusiveword1"
];

const moderateComment = (text) => {
  const normalizedText = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  // 1. Check abusive words
  const words = normalizedText.split(" ");

  const foundBlockedWord = words.some((word) =>
    blockedWords.includes(word)
  );

  if (foundBlockedWord) {
    return {
      allowed: false,
      message: "Your comment contains inappropriate language."
    };
  }

  // 2. Check repeated characters
  if (/(.)\1{9,}/u.test(text)) {
    return {
      allowed: false,
      message: "Please avoid excessive repeated characters."
    };
  }

  // 3. Check excessive special characters
  const specialCharacters = (text.match(/[!@#$%^&*]{1}/g) || []).length;

  if (specialCharacters > 15) {
    return {
      allowed: false,
      message: "Your comment contains too many special characters."
    };
  }

  // 4. Check suspicious links
  const links = text.match(/https?:\/\/\S+/gi) || [];

  if (links.length > 2) {
    return {
      allowed: false,
      message: "Too many links are not allowed in one comment."
    };
  }

  return {
    allowed: true,
    message: "Comment approved."
  };
};

module.exports = moderateComment;
