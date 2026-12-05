'use client'

import { Toaster as Sonner, ToasterProps } from 'sonner'

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      offset={16}
      toastOptions={{
        classNames: {
          toast:
            '!rounded-2xl !border-0 !bg-oz-raised !text-oz-ink !shadow-[0_18px_50px_-18px_rgba(28,20,66,0.45)] !ring-1 !ring-oz-ink/[0.07] !font-sans',
          title: '!text-[14px] !font-semibold !tracking-[-0.01em]',
          description: '!text-[13px] !text-oz-muted',
        },
      }}
      style={
        {
          '--normal-bg': 'var(--oz-raised)',
          '--normal-text': 'var(--oz-ink)',
          '--normal-border': 'transparent',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
