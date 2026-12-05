import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/**
 * Chunky, game-style buttons: a solid "ledge" shadow underneath that the
 * button presses into when tapped.
 */
const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-[14.5px] font-extrabold tracking-[-0.005em] transition-[background-color,color,box-shadow,transform,opacity] duration-150 active:translate-y-[2px] disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-4 focus-visible:ring-[#6A4CFF]/25 aria-invalid:ring-destructive/20 [-webkit-tap-highlight-color:transparent]",
  {
    variants: {
      variant: {
        default:
          'bg-[#6A4CFF] text-white shadow-[0_4px_0_#4527D6] hover:bg-[#7C61FF] active:shadow-[0_1px_0_#4527D6]',
        fun:
          'bg-[linear-gradient(135deg,#7C5CFF,#C43DFF_55%,#FF4D9D)] text-white shadow-[0_4px_0_#A12A86] hover:brightness-110 active:shadow-[0_1px_0_#A12A86]',
        coin:
          'bg-[#FFC024] text-[#4A2E00] shadow-[0_4px_0_#D98E00] hover:bg-[#FFCB45] active:shadow-[0_1px_0_#D98E00]',
        destructive:
          'bg-[#F43F5E] text-white shadow-[0_4px_0_#BE123C] hover:bg-[#F6536F] focus-visible:ring-[#F43F5E]/25 active:shadow-[0_1px_0_#BE123C]',
        outline:
          'bg-white text-[#1C1442] border-2 border-[#E7E1FB] shadow-[0_3px_0_#E7E1FB] hover:bg-[#F8F6FF] hover:border-[#D9CFFD] active:shadow-[0_1px_0_#E7E1FB]',
        secondary:
          'bg-[#EFEAFE] text-[#4527D6] shadow-[0_3px_0_#DCD2FD] hover:bg-[#E7E0FE] active:shadow-[0_1px_0_#DCD2FD]',
        ghost:
          'text-[#1C1442]/75 hover:bg-[#1C1442]/[0.06] hover:text-[#1C1442] active:translate-y-0',
        link: 'text-[#5537EE] underline-offset-4 hover:underline active:translate-y-0',
        dark: 'bg-[#1C1442] text-white shadow-[0_4px_0_#0B0726] hover:bg-[#2A1F63] active:shadow-[0_1px_0_#0B0726]',
        glass: 'bg-white/[0.1] text-white ring-1 ring-inset ring-white/20 hover:bg-white/[0.16] active:translate-y-0',
        white: 'bg-white text-[#1C1442] shadow-[0_4px_0_rgba(28,20,66,0.18)] hover:bg-white/90 active:shadow-[0_1px_0_rgba(28,20,66,0.18)]',
      },
      size: {
        default: 'h-11 px-5 has-[>svg]:px-4',
        sm: 'h-9 gap-1.5 rounded-xl px-3.5 text-[13px] has-[>svg]:px-3',
        lg: 'h-[52px] px-7 text-[16px] has-[>svg]:px-6',
        icon: 'size-11',
        'icon-sm': 'size-9 rounded-xl',
        'icon-lg': 'size-12',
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
      data-variant={variant ?? 'default'}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
