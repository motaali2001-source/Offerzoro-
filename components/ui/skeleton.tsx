import { cn } from '@/lib/utils'

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      className={cn('animate-pulse rounded-xl bg-[#001F33]/[0.06]', className)}
      {...props}
    />
  )
}

export { Skeleton }
