import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center justify-center rounded-full border border-transparent px-2.5 py-[3px] text-[12px] font-semibold leading-4 tracking-[-0.005em] w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow,background-color] overflow-hidden',
  {
    variants: {
      variant: {
        default:
          'bg-[#DDF3FC] text-[#0B5A80] [a&]:hover:bg-[#C6ECFB]',
        secondary:
          'bg-[#001F33]/[0.06] text-[#001F33]/70 [a&]:hover:bg-[#001F33]/[0.09]',
        destructive:
          'bg-red-50 text-red-700 ring-1 ring-inset ring-red-200/70 [a&]:hover:bg-red-100',
        outline:
          'bg-white text-[#001F33]/70 ring-1 ring-inset ring-[#001F33]/10 [a&]:hover:bg-[#F4F9FC]',
        success:
          'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/70',
        warning:
          'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/80',
        solid:
          'bg-[#0279B0] text-white [a&]:hover:bg-[#0A8BCB]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<'span'> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'span'

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
