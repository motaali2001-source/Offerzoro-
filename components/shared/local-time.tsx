"use client"

import { useEffect, useState } from "react"

type Mode = "date" | "datetime" | "time" | "short" | "seconds"

const OPTIONS: Record<Mode, Intl.DateTimeFormatOptions> = {
  date: { month: "short", day: "numeric", year: "numeric" },
  datetime: { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" },
  time: { hour: "numeric", minute: "2-digit" },
  short: { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" },
  seconds: { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" },
}

function format(d: Date, mode: Mode, timeZone?: string) {
  if (Number.isNaN(d.getTime())) return "—"
  return new Intl.DateTimeFormat("en-US", { ...OPTIONS[mode], ...(timeZone ? { timeZone } : {}) }).format(d)
}

/**
 * Shows a date in the visitor's own time zone without a hydration mismatch:
 * the server and the first browser render both use UTC, then it switches to
 * local time right after the page becomes interactive.
 */
export function LocalTime({ value, mode = "date", className }: { value: Date | string | number | null | undefined; mode?: Mode; className?: string }) {
  const [local, setLocal] = useState(false)
  useEffect(() => setLocal(true), [])
  if (value === null || value === undefined || value === "") return <span className={className}>—</span>
  const d = new Date(value)
  return (
    <time dateTime={Number.isNaN(d.getTime()) ? undefined : d.toISOString()} className={className} suppressHydrationWarning>
      {format(d, mode, local ? undefined : "UTC")}
    </time>
  )
}

/** Plain-string version for places like CSV exports (runs only in the browser). */
export function formatLocal(value: Date | string | number, mode: Mode = "datetime") {
  return format(new Date(value), mode)
}
