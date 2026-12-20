import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/**
 * Buttons: flat and quiet. Violet for the main action, ink for strong
 * secondary actions, an outline for everything else. Colours come from the
 * oz-* tokens, so the same buttons work on light and Midnight screens.
 */
const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[14px] font-medium transition-[background-color,color,box-shadow,border-color,opacity] duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-[3px] focus-visible:ring-oz-brand/25 aria-invalid:ring-destructive/20 [-webkit-tap-highlight-color:transparent]",
  {
    variants: {
      variant: {
        default:
          'bg-oz-brand text-white shadow-[0_1px_2px_rgba(16,24,40,0.08),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-oz-brand-hover',
        // Kept for older call sites: both now render as the primary button.
        fun: 'bg-oz-brand text-white shadow-[0_1px_2px_rgba(16,24,40,0.08),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-oz-brand-hover',
        coin: 'bg-oz-ink text-oz-on-ink shadow-[0_1px_2px_rgba(16,24,40,0.12)] hover:bg-oz-ink-hover',
        destructive:
          'bg-[#E5484D] text-white shadow-[0_1px_2px_rgba(16,24,40,0.08)] hover:bg-[#D93D42] focus-visible:ring-[#E5484D]/25',
        outline:
          'border border-oz-field bg-oz-surface text-oz-ink shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:bg-oz-soft hover:border-oz-field-2',
        secondary: 'bg-oz-soft-2 text-oz-ink hover:bg-oz-soft-3',
        ghost: 'text-oz-body hover:bg-oz-soft-2 hover:text-oz-ink',
        link: 'text-oz-brand-text underline-offset-4 hover:underline',
        dark: 'bg-oz-ink text-oz-on-ink shadow-[0_1px_2px_rgba(16,24,40,0.12)] hover:bg-oz-ink-hover',
        glass: 'bg-white/[0.08] text-white ring-1 ring-inset ring-white/15 hover:bg-white/[0.14]',
        white: 'bg-white text-[#0F1222] shadow-[0_1px_2px_rgba(16,24,40,0.1)] hover:bg-white/90',
        // Midnight calls to action: a coin-gold pill, and a frosted one beside it.
        bright:
          'bg-[var(--pz-cta,#D9C29A)] text-[var(--pz-on-cta,#120F0A)] shadow-[inset_0_1px_0_var(--pz-cta-edge,rgba(255,255,255,0.45)),0_10px_26px_-12px_var(--pz-cta-glow,rgba(217,194,154,0.75))] hover:bg-[var(--pz-cta-hi,#F3E6C8)] active:scale-[0.98] transition-[background-color,color,box-shadow,transform]',
        frost:
          'border border-oz-ink/[0.1] bg-oz-ink/[0.06] text-oz-ink backdrop-blur-md hover:border-oz-ink/[0.18] hover:bg-oz-ink/[0.1] active:scale-[0.98] transition-[background-color,color,border-color,transform]',
      },
      size: {
        default: 'h-10 px-4 has-[>svg]:px-3.5',
        sm: 'h-8 gap-1.5 rounded-md px-3 text-[13px] has-[>svg]:px-2.5',
        lg: 'h-12 rounded-xl px-6 text-[15px] has-[>svg]:px-5',
        icon: 'size-10',
        'icon-sm': 'size-8 rounded-md',
        'icon-lg': 'size-12 rounded-xl',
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
