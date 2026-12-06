import type { Theme } from "../../api/settings";

// The theme actually shown: "system" follows the operating system's light or dark preference.
export function resolveTheme(theme: Theme, prefersDark: boolean): "light" | "dark" {
  if (theme === "system") return prefersDark ? "dark" : "light";
  return theme;
}

const darkQuery = () => window.matchMedia?.("(prefers-color-scheme: dark)");

// Applies a theme to the page, and keeps following the system while it is set to "system".
// Returns a function that stops following it.
export function applyTheme(theme: Theme): () => void {
  const query = darkQuery();
  const set = () => {
    document.documentElement.dataset.theme = resolveTheme(theme, query?.matches ?? false);
  };
  set();
  if (theme !== "system" || !query) return () => undefined;
  query.addEventListener("change", set);
  return () => query.removeEventListener("change", set);
}
