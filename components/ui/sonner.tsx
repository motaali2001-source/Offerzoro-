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
            '!rounded-2xl !border-0 !bg-white !text-[#001F33] !shadow-[0_18px_50px_-18px_rgba(0,31,51,0.45)] !ring-1 !ring-[#001F33]/[0.07] !font-sans',
          title: '!text-[14px] !font-semibold !tracking-[-0.01em]',
          description: '!text-[13px] !text-[#546878]',
        },
      }}
      style={
        {
          '--normal-bg': '#FFFFFF',
          '--normal-text': '#001F33',
          '--normal-border': 'transparent',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
