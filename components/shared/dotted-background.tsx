export function DottedBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 bg-oz-brand-soft"
      style={{
        backgroundImage: "radial-gradient(circle, rgba(106,76,255, 0.14) 1.2px, transparent 1.4px)",
        backgroundSize: "22px 22px",
      }}
    />
  )
}
