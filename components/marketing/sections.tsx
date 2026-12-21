import type { ComponentType, ReactNode } from "react"
import { Reveal, Rise } from "@/components/home/reveal"
import { CheckList, Container, Eyebrow } from "@/components/marketing/primitives"

type Icon = ComponentType<{ className?: string }>

/** Split hero used by the product pages: copy on the left, product visual on the right. */
export function ProductHero({
  eyebrow,
  icon,
  title,
  text,
  actions,
  points,
  visual,
}: {
  eyebrow: string
  icon?: Icon
  title: ReactNode
  text: ReactNode
  actions: ReactNode
  points?: string[]
  visual: ReactNode
}) {
  return (
    <section className="relative isolate overflow-hidden">
      <div
        aria-hidden="true"
        className="mn-aurora left-[-10%] top-[-280px] -z-10 h-[620px] w-[820px] bg-[radial-gradient(closest-side,rgba(124,92,255,0.5),transparent)]"
      />
      <div
        aria-hidden="true"
        className="mn-aurora right-[-220px] top-[220px] -z-10 h-[560px] w-[560px] bg-[radial-gradient(closest-side,rgba(47,107,255,0.22),transparent)]"
      />
      <div aria-hidden="true" className="mn-grain -z-10" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-b from-transparent to-[#05060A]" />
      <Container className="grid gap-12 pb-20 pt-10 sm:pt-16 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-16 lg:pb-28">
        <div>
          <Rise>
            <Eyebrow icon={icon}>{eyebrow}</Eyebrow>
          </Rise>
          <Rise delay={60}>
            <h1 className="mt-5 text-balance text-[36px] font-semibold leading-[1.04] text-white sm:text-[52px]">{title}</h1>
          </Rise>
          <Rise delay={120}>
            <p className="mt-5 max-w-[560px] text-pretty text-[18px] leading-[1.6] text-white/[0.62]">{text}</p>
          </Rise>
          <Rise delay={180}>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">{actions}</div>
          </Rise>
          {points && (
            <Rise delay={240}>
              <CheckList items={points} className="mt-8" />
            </Rise>
          )}
        </div>
        <Rise delay={200} y={32}>
          <div className="mist-panel mn-edge relative h-[460px] overflow-hidden rounded-[28px] sm:h-[520px]">{visual}</div>
        </Rise>
      </Container>
    </section>
  )
}

export function StatRow({ stats }: { stats: { value: string; label: string }[] }) {
  return (
    <section>
      <Container>
        <div className="grid divide-y divide-white/[0.08] rounded-[24px] border border-white/[0.09] bg-white/[0.03] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {stats.map((s) => (
            <Reveal key={s.label} className="px-6 py-8 sm:px-8 sm:py-10">
              <p className="font-display text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-white sm:text-[40px]">{s.value}</p>
              <p className="mt-3 max-w-[280px] text-[15px] leading-snug text-white/55">{s.label}</p>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}

export function FeatureGrid({ features }: { features: { icon: Icon; title: string; text: string }[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
      {features.map((f, i) => (
        <Reveal key={f.title} delay={i * 70} className="rounded-[22px] border border-white/[0.08] bg-white/[0.025] p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7C5CFF]/15 text-[#B2A4FF] ring-1 ring-inset ring-[#7C5CFF]/25">
            <f.icon className="h-5 w-5" />
          </span>
          <p className="mt-5 text-[17px] font-semibold tracking-[-0.015em] text-white">{f.title}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-white/60">{f.text}</p>
        </Reveal>
      ))}
    </div>
  )
}

export function Steps({ steps }: { steps: { title: string; text: string }[] }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
      {steps.map((s, i) => (
        <Reveal as="li" key={s.title} delay={i * 80} className="relative rounded-[22px] border border-white/[0.08] bg-white/[0.025] p-6">
          <span className="mn-outline-num font-display text-[38px] font-semibold leading-none">{String(i + 1).padStart(2, "0")}</span>
          <p className="mt-5 text-[17px] font-semibold tracking-[-0.015em] text-white">{s.title}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-white/60">{s.text}</p>
        </Reveal>
      ))}
    </ol>
  )
}

/** The flow of money and rewards: advertiser → offerwall → users. */
export function FlowDiagram({ nodes, note }: { nodes: { icon: Icon; title: string; text: string }[]; note?: ReactNode }) {
  return (
    <Reveal className="mn-edge relative overflow-hidden rounded-[26px] bg-[#0B0C14] p-5 sm:p-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[300px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.18),transparent)]"
      />
      <div className="relative grid gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:items-center">
        {nodes.map((n, i) => (
          <div key={n.title} className="contents">
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#7C5CFF]/15 text-[#B2A4FF] ring-1 ring-inset ring-[#7C5CFF]/25">
                <n.icon className="h-5 w-5" />
              </span>
              <p className="mt-3 text-[16px] font-semibold text-white">{n.title}</p>
              <p className="mx-auto mt-1 max-w-[240px] text-[14px] leading-relaxed text-white/55">{n.text}</p>
            </div>
            {i < nodes.length - 1 && (
              <div aria-hidden="true" className="flex items-center justify-center text-[#8C70FF]">
                <svg viewBox="0 0 48 16" className="h-4 w-12 rotate-90 lg:rotate-0" fill="none">
                  <path d="M0 8h44M38 2l6 6-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            )}
          </div>
        ))}
      </div>
      {note && <p className="relative mx-auto mt-6 max-w-[720px] text-center text-[14.5px] leading-relaxed text-white/55">{note}</p>}
    </Reveal>
  )
}
