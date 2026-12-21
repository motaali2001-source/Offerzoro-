import Link from "next/link"
import type { ComponentType, ReactNode } from "react"
import { ArrowRight, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/home/reveal"
import { cn } from "@/lib/utils"

type Icon = ComponentType<{ className?: string }>

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-5 sm:px-8", className)}>{children}</div>
}

/** Small label above a section title: a short violet rule, then the words in spaced capitals. */
export function Eyebrow({ icon: EyebrowIcon, children, className }: { icon?: Icon; children: ReactNode; className?: string; light?: boolean }) {
  return (
    <p className={cn("inline-flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#c2b4ff]", className)}>
      {EyebrowIcon ? <EyebrowIcon className="h-4 w-4" /> : <span aria-hidden="true" className="h-[3px] w-6 rounded-full bg-[#a892ff]" />}
      {children}
    </p>
  )
}

export function SectionHeading({
  eyebrow,
  icon,
  title,
  text,
  align = "center",
  action,
  className,
}: {
  eyebrow?: string
  icon?: Icon
  title: ReactNode
  text?: ReactNode
  align?: "center" | "left"
  action?: ReactNode
  className?: string
}) {
  return (
    <Reveal
      className={cn(
        align === "center" ? "mx-auto max-w-[760px] text-center" : "flex flex-col gap-4 md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className={align === "left" ? "max-w-[680px]" : undefined}>
        {eyebrow && <Eyebrow icon={icon}>{eyebrow}</Eyebrow>}
        <h2 className={cn("text-balance text-[32px] font-semibold leading-[1.06] text-oz-ink sm:text-[46px]", eyebrow && "mt-4")}>{title}</h2>
        {text && (
          <p className={cn("mt-4 text-pretty text-[16.5px] leading-[1.65] text-oz-muted sm:text-[18px]", align === "center" && "mx-auto max-w-[620px]")}>{text}</p>
        )}
      </div>
      {action && align === "left" && <div className="shrink-0">{action}</div>}
    </Reveal>
  )
}

/**
 * A link styled as a button. Internal paths use Next's Link. On the Midnight
 * site the main action is a violet button and "outline" a frosted one.
 */
export function CtaLink({
  href,
  children,
  variant = "default",
  size = "lg",
  className,
}: {
  href: string
  children: ReactNode
  variant?: "default" | "outline" | "dark" | "white" | "glass"
  size?: "default" | "lg"
  className?: string
}) {
  const internal = href.startsWith("/") || href.startsWith("#")
  const look = variant === "default" ? "bright" : variant === "outline" ? "frost" : variant
  return (
    <Button
      asChild
      variant={look}
      size={size}
      className={cn("group rounded-full", size === "lg" && "h-[52px] px-7 text-[15.5px] font-semibold has-[>svg]:px-6", className)}
    >
      {internal ? <Link href={href}>{children}</Link> : <a href={href}>{children}</a>}
    </Button>
  )
}

/** "Learn more →" style text link. */
export function ArrowLink({ href, children, className, light }: { href: string; children: ReactNode; className?: string; light?: boolean }) {
  const cls = cn(
    "group inline-flex items-center gap-1.5 text-[14.5px] font-medium transition-colors",
    light ? "text-white hover:text-white/80" : "text-oz-brand-ink hover:text-oz-brand-ink",
    className,
  )
  const inner = (
    <>
      {children}
      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
    </>
  )
  return href.startsWith("/") || href.startsWith("#") ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <a href={href} className={cls}>
      {inner}
    </a>
  )
}

export function CheckList({ items, className, light }: { items: ReactNode[]; className?: string; light?: boolean }) {
  return (
    <ul className={cn("space-y-3", className)}>
      {items.map((item, i) => (
        <li key={i} className={cn("flex items-start gap-3 text-[15.5px] leading-snug", light ? "text-white/85" : "text-oz-body")}>
          <span
            className={cn(
              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
              light ? "bg-white/15 text-white" : "bg-[#34D399]/15 text-[#34D399]",
            )}
          >
            <Check className="h-3 w-3" strokeWidth={3} />
          </span>
          {item}
        </li>
      ))}
    </ul>
  )
}
