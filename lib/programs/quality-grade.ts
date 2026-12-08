import type { QualityGrade } from "@/lib/programs/quality"

/** How each traffic-quality grade looks and reads to a publisher. */
export const GRADE: Record<QualityGrade, { label: string; color: string; text: string }> = {
  excellent: { label: "Excellent", color: "#3DDC97", text: "Advertisers love traffic like yours. Keep doing what you're doing." },
  good: { label: "Good", color: "#8CD9FF", text: "Healthy traffic, with a thing or two worth fixing below." },
  attention: { label: "Needs attention", color: "#F6C454", text: "A few patterns could get conversions reversed. The tips below show what to change." },
  risk: { label: "At risk", color: "#FF8080", text: "Advertisers may reverse or refuse this traffic. Fix the issues below, and talk to Support if you need help." },
  new: { label: "Not enough data", color: "#A9B1C4", text: "Your score appears after about 30 clicks or 5 conversions in the last 30 days." },
}
