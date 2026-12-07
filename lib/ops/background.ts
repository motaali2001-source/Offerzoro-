import { after } from "next/server"

/**
 * Runs work (emails, mostly) after the response is sent. On Vercel, after()
 * keeps the function alive until it finishes; a bare un-awaited promise can be
 * frozen mid-send. Outside a request (scripts) it simply runs.
 */
export function background(task: () => Promise<unknown>): void {
  const run = () =>
    task().catch((error) => {
      console.error("[background]", error)
    })
  try {
    after(run)
  } catch {
    void run()
  }
}
