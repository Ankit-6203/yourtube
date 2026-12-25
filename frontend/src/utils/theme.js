const THEME_KEY = "theme";
const PREFERENCE_KEY = "themePreference";

export function getThemePreference() {
  const savedPreference = localStorage.getItem(PREFERENCE_KEY);

  if (["auto", "light", "dark"].includes(savedPreference)) {
    return savedPreference;
  }

  // Preserve an existing manual preference from older YourTube versions.
  const legacyTheme = localStorage.getItem(THEME_KEY);

  if (["light", "dark"].includes(legacyTheme)) {
    return legacyTheme;
  }

  return "auto";
}

export function getISTTheme() {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);

  return hour >= 5 && hour < 12 ? "light" : "dark";
}

export function applyThemePreference(preference = getThemePreference()) {
  const validPreference = ["auto", "light", "dark"].includes(preference)
    ? preference
    : "auto";

  const effectiveTheme =
    validPreference === "auto" ? getISTTheme() : validPreference;

  localStorage.setItem(PREFERENCE_KEY, validPreference);
  localStorage.setItem(THEME_KEY, effectiveTheme);

  document.documentElement.classList.toggle(
    "dark",
    effectiveTheme === "dark"
  );

  return effectiveTheme;
}

export function initializeTheme() {
  return applyThemePreference(getThemePreference());
}
