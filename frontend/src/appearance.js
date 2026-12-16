export const themeOptions = ["light", "dark", "system"];
export const isThemePreference = (value) => themeOptions.includes(value);
export function readAppearance() {
  try {
    const value = localStorage.getItem("nook.appearance");
    return isThemePreference(value) ? value : null;
  } catch {
    return null;
  }
}
export function rememberAppearance(value) {
  if (!isThemePreference(value)) return;
  try {
    localStorage.setItem("nook.appearance", value);
  } catch {
    /* funciona em memória */
  }
}
export function resolveAppearance(preference, darkSystem) {
  return preference === "dark" || (preference === "system" && darkSystem)
    ? "dark"
    : "light";
}
