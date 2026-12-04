// Auto-detect conversion "steps" from a free-form offer description.
//
// Used when creating custom offers so the offerwall widget can show a
// "Steps to Earn" checklist (stored on offer.conversionEvents).
//
// Detection strategy (in priority order):
//  1. Numbered lines:        "1. Install the app"  /  "1) Reach level 5"
//  2. Step-prefixed lines:   "Step 1: Sign up"
//  3. Bulleted lines:        "- Deposit $10"  /  "• Complete a survey"
//  4. Fallback: if none of the above match but the text contains multiple
//     sentences joined by "then"/newlines, split into rough steps.
//
// Each detected step matches the widget's ConversionStep shape: { id, action }.

export interface DetectedStep {
  id: string
  action: string
}

function clean(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/[.;,\s]+$/, "")
    .trim()
}

export function detectSteps(description?: string | null): DetectedStep[] {
  if (!description) return []

  const lines = description
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  const steps: string[] = []

  // 1 + 2 + 3: line-based markers
  const numbered = /^(?:step\s*)?\d+\s*[).:-]\s*(.+)$/i
  const bulleted = /^[-*•·–—]\s*(.+)$/

  for (const line of lines) {
    const numMatch = line.match(numbered)
    if (numMatch) {
      steps.push(clean(numMatch[1]))
      continue
    }
    const bulletMatch = line.match(bulleted)
    if (bulletMatch) {
      steps.push(clean(bulletMatch[1]))
      continue
    }
  }

  // 4: fallback — split a single line on " then " / "; " when no markers found
  if (steps.length === 0 && lines.length === 1) {
    const parts = lines[0]
      .split(/\s*(?:,?\s*then\s+|;\s+|\u2192|->)\s*/i)
      .map(clean)
      .filter(Boolean)
    if (parts.length > 1) {
      steps.push(...parts)
    }
  }

  // Only treat as a multi-step offer when we found at least 2 distinct steps.
  if (steps.length < 2) return []

  return steps.slice(0, 25).map((action, idx) => ({
    id: `step_${idx + 1}`,
    action,
  }))
}
