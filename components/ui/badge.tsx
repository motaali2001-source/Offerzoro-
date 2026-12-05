import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center justify-center rounded-full border border-transparent px-2.5 py-[3px] text-[12px] font-extrabold leading-4 w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow,background-color] overflow-hidden',
  {
    variants: {
      variant: {
        default: 'bg-[#EDE7FF] text-[#4527D6] [a&]:hover:bg-[#E1D8FF]',
        secondary: 'bg-[#1C1442]/[0.06] text-[#1C1442]/70 [a&]:hover:bg-[#1C1442]/[0.09]',
        destructive: 'bg-[#FFE4EA] text-[#C0123C] [a&]:hover:bg-[#FFD3DD]',
        outline: 'bg-white text-[#1C1442]/70 ring-2 ring-inset ring-[#EEE9FD] [a&]:hover:bg-[#F8F6FF]',
        success: 'bg-[#DCFBEF] text-[#067A55]',
        warning: 'bg-[#FFF1D3] text-[#9A5600]',
        coin: 'bg-[#FFF3C4] text-[#7A4B00]',
        candy: 'bg-[#FFE3F1] text-[#B5156A]',
        solid: 'bg-[#6A4CFF] text-white [a&]:hover:bg-[#7C61FF]',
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
