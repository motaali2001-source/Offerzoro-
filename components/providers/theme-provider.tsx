"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"

/**
 * OfferZoro is designed as a light product (with its own dark hero panels), so the
 * theme is forced to light everywhere. This stops phones in dark mode, or an old
 * saved "dark" choice, from turning some cards dark on a light page.
 *
 * The provider renders the same tree on the server and on the client, so the
 * page is never re-mounted after it loads.
 */
export function ThemeProvider({ children, ...props }: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props} forcedTheme="light" enableSystem={false} defaultTheme="light">
      {children}
    </NextThemesProvider>
  )
}
