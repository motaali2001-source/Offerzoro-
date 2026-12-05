import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center justify-center rounded-full border border-transparent px-2 py-0.5 text-[12px] font-medium leading-4 w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow,background-color] overflow-hidden',
  {
    variants: {
      variant: {
        default: 'bg-oz-brand-soft text-oz-brand-ink [a&]:hover:bg-oz-brand-soft-2',
        secondary: 'bg-oz-soft-2 text-oz-body [a&]:hover:bg-oz-soft-3',
        destructive: 'bg-oz-bad-soft text-oz-bad [a&]:hover:bg-oz-bad-line',
        outline: 'border-oz-line bg-oz-surface text-oz-body [a&]:hover:bg-oz-soft',
        success: 'bg-oz-good-soft text-oz-good',
        warning: 'bg-oz-warn-soft text-oz-warn',
        coin: 'bg-oz-warn-soft text-oz-warn',
        candy: 'bg-oz-pink-soft text-oz-pink',
        solid: 'bg-oz-brand text-white [a&]:hover:bg-oz-brand-hover',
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
