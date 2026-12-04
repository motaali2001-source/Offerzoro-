import type { ComponentType, ReactNode } from "react"
import { ChevronRight } from "lucide-react"
import Link from "next/link"
import { PageHero } from "@/components/shared/ui-kit"

interface BreadcrumbItem {
  label: string
  href?: string
}

interface PageHeaderProps {
  title: ReactNode
  description?: ReactNode
  breadcrumbs?: BreadcrumbItem[]
  actions?: ReactNode
  eyebrow?: ReactNode
  icon?: ComponentType<{ className?: string }>
  children?: ReactNode
}

/**
 * Admin page header: a compact version of the dark hero used across OfferZoro.
 * Breadcrumbs, when given, take the place of the eyebrow label.
 */
export function PageHeader({ title, description, breadcrumbs, actions, eyebrow, icon, children }: PageHeaderProps) {
  const crumbs =
    breadcrumbs && breadcrumbs.length > 0 ? (
      <nav className="flex min-w-0 items-center gap-1 text-[12.5px] font-medium text-white/50" aria-label="Breadcrumb">
        {breadcrumbs.map((item, index) => (
          <span key={index} className="flex min-w-0 items-center gap-1">
            {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/30" />}
            {item.href ? (
              <Link href={item.href} className="truncate transition-colors hover:text-white">
                {item.label}
              </Link>
            ) : (
              <span className="truncate text-white/80">{item.label}</span>
            )}
          </span>
        ))}
      </nav>
    ) : null

  return (
    <PageHero
      size="compact"
      eyebrow={eyebrow}
      kicker={crumbs}
      icon={icon}
      title={title}
      description={description}
      actions={actions}
    >
      {children}
    </PageHero>
  )
}
