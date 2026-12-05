import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center justify-center rounded-full border border-transparent px-2 py-0.5 text-[12px] font-medium leading-4 w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow,background-color] overflow-hidden',
  {
    variants: {
      variant: {
        default: 'bg-[#F2F0FF] text-[#4C2EE6] [a&]:hover:bg-[#E7E3FF]',
        secondary: 'bg-[#F2F3F7] text-[#3D4152] [a&]:hover:bg-[#E9EBF1]',
        destructive: 'bg-[#FDECEC] text-[#C2272D] [a&]:hover:bg-[#FBDCDD]',
        outline: 'border-[#E8EAF0] bg-white text-[#3D4152] [a&]:hover:bg-[#F7F8FA]',
        success: 'bg-[#E7F8F1] text-[#047857]',
        warning: 'bg-[#FEF5E2] text-[#9A5B00]',
        coin: 'bg-[#FEF5E2] text-[#9A5B00]',
        candy: 'bg-[#FDECF5] text-[#BE185D]',
        solid: 'bg-[#5B3DF5] text-white [a&]:hover:bg-[#4C2EE6]',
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
