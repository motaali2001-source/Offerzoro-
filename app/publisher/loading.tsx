import { Shimmer } from "@/components/shared/ui-kit"

/** Placeholder in the shape of a publisher screen: header, metric strip and two cards. */
export default function PublisherLoading() {
  return (
    <div className="space-y-6 sm:space-y-7" aria-busy="true" aria-label="Loading">
      <div>
        <Shimmer className="h-3.5 w-24 rounded-full" />
        <Shimmer className="mt-3 h-8 w-64 max-w-full rounded-full" />
        <Shimmer className="mt-3 h-4 w-96 max-w-full rounded-full" />
      </div>
      <div className="grid grid-cols-2 overflow-hidden rounded-[22px] border border-white/[0.07] lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="border-white/[0.06] p-5 [&:nth-child(n+3)]:border-t lg:[&:nth-child(n+3)]:border-t-0 [&:not(:first-child)]:border-l">
            <Shimmer className="h-3 w-16 rounded-full" />
            <Shimmer className="mt-3 h-7 w-24 rounded-full" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-[22px] border border-white/[0.07] p-6 lg:col-span-8">
          <Shimmer className="h-3 w-24 rounded-full" />
          <Shimmer className="mt-6 h-48 w-full rounded-2xl" />
        </div>
        <div className="space-y-3 rounded-[22px] border border-white/[0.07] p-6 lg:col-span-4">
          <Shimmer className="h-3 w-20 rounded-full" />
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 pt-2">
              <Shimmer className="h-10 w-10 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Shimmer className="h-3.5 w-2/3 rounded-full" />
                <Shimmer className="h-3 w-1/3 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
