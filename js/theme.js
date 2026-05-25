/**
 * Light / dark theme application and persistence helpers.
 */

export const THEMES = ["dark", "light"];

export function resolveTheme(value) {
  return value === "light" ? "light" : "dark";
}

export function isDarkTheme(theme) {
  return resolveTheme(theme) === "dark";
}

/** Apply theme class to <html> before paint (inline script uses same logic). */
export function applyThemeClass(theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", isDarkTheme(theme));
}

export function chartLegendColor(theme) {
  return isDarkTheme(theme) ? "#a1a1aa" : "#52525b";
}

export function chartTooltipTheme(theme) {
  return isDarkTheme(theme)
    ? { bg: "#18181b", border: "#3f3f46", title: "#fafafa", body: "#d4d4d8" }
    : { bg: "#ffffff", border: "#e4e4e7", title: "#18181b", body: "#52525b" };
}
