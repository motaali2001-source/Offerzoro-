import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full text-[14px] font-semibold tracking-[-0.01em] transition-[background-color,color,box-shadow,transform,opacity] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-[3px] focus-visible:ring-[#6C5CFF]/30 aria-invalid:ring-destructive/20 [-webkit-tap-highlight-color:transparent]",
  {
    variants: {
      variant: {
        default:
          'bg-[#6C5CFF] text-white shadow-[0_10px_24px_-12px_rgba(108,92,255,0.85)] hover:bg-[#7B6CFF]',
        destructive:
          'bg-red-600 text-white shadow-[0_10px_24px_-14px_rgba(220,38,38,0.8)] hover:bg-red-500 focus-visible:ring-red-500/30',
        outline:
          'bg-white text-[#0B0A1F] ring-1 ring-inset ring-[#0B0A1F]/[0.12] hover:bg-[#F7F6FC] hover:ring-[#0B0A1F]/20',
        secondary:
          'bg-[#0B0A1F]/[0.06] text-[#0B0A1F] hover:bg-[#0B0A1F]/[0.1]',
        ghost:
          'text-[#0B0A1F]/75 hover:bg-[#0B0A1F]/[0.06] hover:text-[#0B0A1F]',
        link: 'text-[#5B4BF0] underline-offset-4 hover:underline active:scale-100',
        dark: 'bg-[#0B0A1F] text-white hover:bg-[#1C1A38]',
        glass: 'bg-white/[0.08] text-white ring-1 ring-inset ring-white/15 hover:bg-white/[0.14]',
        white: 'bg-white text-[#0B0A1F] shadow-[0_10px_24px_-14px_rgba(0,0,0,0.6)] hover:bg-white/90',
      },
      size: {
        default: 'h-10 px-5 has-[>svg]:px-4',
        sm: 'h-9 gap-1.5 px-3.5 text-[13px] has-[>svg]:px-3',
        lg: 'h-12 px-7 text-[15px] has-[>svg]:px-6',
        icon: 'size-10',
        'icon-sm': 'size-9',
        'icon-lg': 'size-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : 'button'

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
