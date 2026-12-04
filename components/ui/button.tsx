import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full text-[14px] font-semibold tracking-[-0.01em] transition-[background-color,color,box-shadow,transform,opacity] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-[3px] focus-visible:ring-[#0279B0]/30 aria-invalid:ring-destructive/20 [-webkit-tap-highlight-color:transparent]",
  {
    variants: {
      variant: {
        default:
          'bg-[#0279B0] text-white shadow-[0_10px_24px_-12px_rgba(2,121,176,0.85)] hover:bg-[#0A8BCB]',
        destructive:
          'bg-red-600 text-white shadow-[0_10px_24px_-14px_rgba(220,38,38,0.8)] hover:bg-red-500 focus-visible:ring-red-500/30',
        outline:
          'bg-white text-[#001F33] ring-1 ring-inset ring-[#001F33]/[0.12] hover:bg-[#F4F9FC] hover:ring-[#001F33]/20',
        secondary:
          'bg-[#001F33]/[0.06] text-[#001F33] hover:bg-[#001F33]/[0.1]',
        ghost:
          'text-[#001F33]/75 hover:bg-[#001F33]/[0.06] hover:text-[#001F33]',
        link: 'text-[#03679A] underline-offset-4 hover:underline active:scale-100',
        dark: 'bg-[#001F33] text-white hover:bg-[#0D2B40]',
        glass: 'bg-white/[0.08] text-white ring-1 ring-inset ring-white/15 hover:bg-white/[0.14]',
        white: 'bg-white text-[#001F33] shadow-[0_10px_24px_-14px_rgba(0,0,0,0.6)] hover:bg-white/90',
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
