export function DottedBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 bg-[#EEF6FA]"
      style={{
        backgroundImage: "radial-gradient(circle, rgba(2,121,176, 0.14) 1.2px, transparent 1.4px)",
        backgroundSize: "22px 22px",
      }}
    />
  )
}
