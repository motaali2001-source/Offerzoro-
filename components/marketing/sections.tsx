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
      <div aria-hidden="true" className="grid-fade absolute inset-x-0 top-0 -z-10 h-[560px]" />
      <Container className="grid gap-12 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-16 lg:pb-28">
        <div>
          <Rise>
            <Eyebrow icon={icon}>{eyebrow}</Eyebrow>
          </Rise>
          <Rise delay={60}>
            <h1 className="mt-4 text-balance text-[40px] font-semibold leading-[1.04] tracking-[-0.04em] text-[#0F1222] sm:text-[56px]">{title}</h1>
          </Rise>
          <Rise delay={120}>
            <p className="mt-5 max-w-[560px] text-pretty text-[18px] leading-[1.6] text-[#5F6479]">{text}</p>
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
          <div className="mist-panel relative h-[460px] overflow-hidden rounded-[28px] border border-[#E8EAF0] sm:h-[520px]">{visual}</div>
        </Rise>
      </Container>
    </section>
  )
}

export function StatRow({ stats }: { stats: { value: string; label: string }[] }) {
  return (
    <section className="border-y border-[#E8EAF0] bg-[#F7F8FA]">
      <Container>
        <div className="grid divide-y divide-[#E8EAF0] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {stats.map((s) => (
            <Reveal key={s.label} className="px-2 py-10 sm:px-8 sm:first:pl-0">
              <p className="text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[#0F1222] sm:text-[40px]">{s.value}</p>
              <p className="mt-3 max-w-[280px] text-[15px] leading-snug text-[#5F6479]">{s.label}</p>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}

export function FeatureGrid({ features }: { features: { icon: Icon; title: string; text: string }[] }) {
  return (
    <div className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
      {features.map((f, i) => (
        <Reveal key={f.title} delay={i * 70}>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E8EAF0] bg-white text-[#5B3DF5] shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
            <f.icon className="h-5 w-5" />
          </span>
          <p className="mt-5 text-[17px] font-semibold tracking-[-0.015em] text-[#0F1222]">{f.title}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-[#5F6479]">{f.text}</p>
        </Reveal>
      ))}
    </div>
  )
}

export function Steps({ steps }: { steps: { title: string; text: string }[] }) {
  return (
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((s, i) => (
        <Reveal as="li" key={s.title} delay={i * 80} className="relative rounded-2xl border border-[#E8EAF0] bg-white p-6">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0F1222] text-[13px] font-semibold text-white">{i + 1}</span>
          <p className="mt-5 text-[17px] font-semibold tracking-[-0.015em] text-[#0F1222]">{s.title}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-[#5F6479]">{s.text}</p>
        </Reveal>
      ))}
    </ol>
  )
}

/** The flow of money and rewards: advertiser → offerwall → users. */
export function FlowDiagram({ nodes, note }: { nodes: { icon: Icon; title: string; text: string }[]; note?: ReactNode }) {
  return (
    <Reveal className="rounded-[24px] border border-[#E8EAF0] bg-white p-6 sm:p-10">
      <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:items-center">
        {nodes.map((n, i) => (
          <div key={n.title} className="contents">
            <div className="rounded-2xl bg-[#F7F8FA] p-5 text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#5B3DF5] shadow-[0_1px_2px_rgba(16,24,40,0.06)]">
                <n.icon className="h-5 w-5" />
              </span>
              <p className="mt-3 text-[16px] font-semibold text-[#0F1222]">{n.title}</p>
              <p className="mx-auto mt-1 max-w-[240px] text-[14px] leading-relaxed text-[#5F6479]">{n.text}</p>
            </div>
            {i < nodes.length - 1 && (
              <div aria-hidden="true" className="flex items-center justify-center text-[#B4B8C5]">
                <svg viewBox="0 0 48 16" className="h-4 w-12 rotate-90 lg:rotate-0" fill="none">
                  <path d="M0 8h44M38 2l6 6-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            )}
          </div>
        ))}
      </div>
      {note && <p className="mx-auto mt-6 max-w-[720px] text-center text-[14.5px] leading-relaxed text-[#5F6479]">{note}</p>}
    </Reveal>
  )
}
