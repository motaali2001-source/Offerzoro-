/** Compact companion to the full daily chart. Each metric uses its own scale. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2 || !values.every(Number.isFinite) || values.every((v) => v === 0)) return null
  const low = Math.min(0, ...values)
  const range = Math.max(...values, 0) - low
  const points = values.map((y, i) => [i * 200 / (values.length - 1), 31 - 28 * (y - low) / range])
  const path = points.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ")
  return (
    <svg className="oz-spark" aria-hidden="true" viewBox="0 0 200 34" preserveAspectRatio="none">
      <path d={`${path} L200,34 H0Z`} fill="currentColor" opacity=".08" />
      <path d={path} pathLength="1" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
