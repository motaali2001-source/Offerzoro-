"use client"

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

const fmtDay = (d: string) => {
  const [, m, day] = d.split("-").map(Number)
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${day}`
}

/**
 * One measure per chart (clicks and conversions have very different scales,
 * so they get separate charts rather than two y-axes).
 */
export function WallMiniChart({
  data,
  dataKey,
  title,
  color,
  id,
}: {
  data: { day: string; clicks: number; conversions: number; points: number }[]
  dataKey: "clicks" | "conversions" | "points"
  title: string
  color: string
  id: string
}) {
  const total = data.reduce((s, d) => s + d[dataKey], 0)
  return (
    <figure className="min-w-0 rounded-[22px] bg-white p-4 ring-1 ring-[#0B0A1F]/[0.06] sm:p-5">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium text-[#6B6A80]">{title}</span>
        <span className="text-[20px] font-semibold tracking-[-0.03em] tabular-nums text-[#0B0A1F]">{total.toLocaleString("en-US")}</span>
      </figcaption>
      <div className="mt-3 h-[150px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -8 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.22} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#0B0A1F" strokeOpacity={0.06} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#6B6A80" }} tickFormatter={fmtDay} minTickGap={28} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "#6B6A80" }}
              allowDecimals={false}
              width={40}
              tickFormatter={(v: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v)}
            />
            <Tooltip
              cursor={{ stroke: "#0B0A1F", strokeOpacity: 0.15 }}
              labelFormatter={(v) => fmtDay(String(v))}
              formatter={(v) => [Number(v).toLocaleString("en-US"), title]}
              contentStyle={{ borderRadius: 14, border: "none", boxShadow: "0 12px 30px -12px rgba(11,10,31,.35)", fontSize: 13 }}
            />
            <Area type="monotone" isAnimationActive={false} dataKey={dataKey} stroke={color} strokeWidth={2} fill={`url(#${id})`} activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}
