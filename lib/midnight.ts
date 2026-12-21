import type { Viewport } from "next"

/**
 * Browser chrome for the Midnight screens (public site, sign-in, publisher
 * dashboard): a near-black status bar and dark form controls, matching the
 * page instead of the light default from the root layout.
 */
export const MIDNIGHT_VIEWPORT: Viewport = {
  themeColor: "#05060A",
  colorScheme: "dark",
}
