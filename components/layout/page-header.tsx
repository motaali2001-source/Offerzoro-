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
 * Admin page header: title, description and actions. Breadcrumbs, when
 * given, take the place of the eyebrow label.
 */
export function PageHeader({ title, description, breadcrumbs, actions, eyebrow, icon, children }: PageHeaderProps) {
  const crumbs =
    breadcrumbs && breadcrumbs.length > 0 ? (
      <nav className="flex min-w-0 items-center gap-1 text-[13px] font-medium text-[#5F6479]" aria-label="Breadcrumb">
        {breadcrumbs.map((item, index) => (
          <span key={index} className="flex min-w-0 items-center gap-1">
            {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#B4B8C5]" />}
            {item.href ? (
              <Link href={item.href} className="truncate transition-colors hover:text-[#0F1222]">
                {item.label}
              </Link>
            ) : (
              <span className="truncate text-[#0F1222]">{item.label}</span>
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
