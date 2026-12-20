/** The publisher panel's theme choice, shared by the server layout and the switch. */
export type PzTheme = "dark" | "light"
export const PZ_THEME_COOKIE = "oz-pz-theme"
/** Browser bar colour for each theme (matches the page canvas). */
export const PZ_BAR_COLOR: Record<PzTheme, string> = { dark: "#000000", light: "#F1F1ED" }
