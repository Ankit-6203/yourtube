
const LanguageDetect = require("languagedetect");

const detector = new LanguageDetect();

const languageCodes = {
  english: "en",
  hindi: "hi",
  gujarati: "gu",
  bengali: "bn",
  tamil: "ta",
  telugu: "te",
  marathi: "mr",
  spanish: "es",
  french: "fr",
  german: "de",
  italian: "it",
  portuguese: "pt",
  russian: "ru",
  japanese: "ja",
  korean: "ko",
  chinese: "zh"
};

// Common Hindi words written using English letters.
const hindiWords = new Set([
  "kaise", "kaisa", "kaisi",
  "hain", "hai", "ho",
  "kya", "kyun", "kyu",
  "kahan", "kaha", "kab", "kaun",
  "aap", "ap", "tum",
  "mera", "meri", "mere",
  "tera", "teri", "tere",
  "hum", "ham", "hume",
  "mujhe", "mujhko", "tumhe", "aapko",
  "nahi", "nahin", "nhi",
  "achha", "acha", "accha",
  "bahut", "bohot",
  "raha", "rahi", "rahe",
  "kar", "karo", "karna", "karte",
  "chahiye", "naam", "ghar",
  "aur", "lekin", "bhi",
  "yeh", "ye", "woh", "wo",
  "iska", "uska", "iski", "uski",
  "ka", "ki", "ke", "ko", "se"
]);

const detectLanguage = (text) => {
  if (!text || typeof text !== "string") {
    return "en";
  }

  // Detect Hindi written in Devanagari script.
  if (/[\u0900-\u097F]/.test(text)) {
    return "hi";
  }

  // Normalize repeated letters: hooo becomes ho.
  const normalizedText = text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/(.)\1{2,}/g, "$1");

  const words = normalizedText.match(/[a-z]+/g) || [];

  // Count recognizable Hindi words.
  const hindiWordCount = words.filter(
    (word) => hindiWords.has(word)
  ).length;

  // Two or more Hindi words indicate likely Romanized Hindi.
  if (hindiWordCount >= 2) {
    return "hi";
  }

  // Fall back to the existing language detector.
  const detected = detector.detect(normalizedText, 1);

  if (!detected || detected.length === 0) {
    return "en";
  }

  const languageName = detected[0][0].toLowerCase();

  return languageCodes[languageName] || "en";
};

module.exports = detectLanguage;
