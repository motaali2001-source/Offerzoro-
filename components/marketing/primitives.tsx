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

/** Small label above a section title. */
export function Eyebrow({ icon: EyebrowIcon, children, className, light }: { icon?: Icon; children: ReactNode; className?: string; light?: boolean }) {
  return (
    <p className={cn("inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.12em]", light ? "text-[#B9AEFF]" : "text-[#5B3DF5]", className)}>
      {EyebrowIcon && <EyebrowIcon className="h-4 w-4" />}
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
        <h2 className={cn("text-balance text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#0F1222] sm:text-[44px]", eyebrow && "mt-3")}>{title}</h2>
        {text && (
          <p className={cn("mt-4 text-pretty text-[16.5px] leading-[1.65] text-[#5F6479] sm:text-[18px]", align === "center" && "mx-auto max-w-[620px]")}>{text}</p>
        )}
      </div>
      {action && align === "left" && <div className="shrink-0">{action}</div>}
    </Reveal>
  )
}

/** A link styled as a button. Internal paths use Next's Link. */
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
  return (
    <Button asChild variant={variant} size={size} className={cn("group", className)}>
      {internal ? <Link href={href}>{children}</Link> : <a href={href}>{children}</a>}
    </Button>
  )
}

/** "Learn more →" style text link. */
export function ArrowLink({ href, children, className, light }: { href: string; children: ReactNode; className?: string; light?: boolean }) {
  const cls = cn(
    "group inline-flex items-center gap-1.5 text-[14.5px] font-medium transition-colors",
    light ? "text-white hover:text-white/80" : "text-[#4C2EE6] hover:text-[#3F23C4]",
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
        <li key={i} className={cn("flex items-start gap-3 text-[15.5px] leading-snug", light ? "text-white/85" : "text-[#3D4152]")}>
          <span
            className={cn(
              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
              light ? "bg-white/15 text-white" : "bg-[#F2F0FF] text-[#5B3DF5]",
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
