"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"

/**
 * The theme is fixed per screen, not chosen by the visitor: the public site,
 * sign-in and the publisher dashboard use the Midnight look (the "midnight"
 * class in the page), the admin console stays light. Forcing next-themes to
 * light stops phones in dark mode, or an old saved "dark" choice, from
 * flipping parts of a page. Colour scheme comes from CSS (globals.css), so
 * next-themes doesn't set it on <html>.
 *
 * The provider renders the same tree on the server and on the client, so the
 * page is never re-mounted after it loads.
 */
export function ThemeProvider({ children, ...props }: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props} forcedTheme="light" enableSystem={false} enableColorScheme={false} defaultTheme="light">
      {children}
    </NextThemesProvider>
  )
}
