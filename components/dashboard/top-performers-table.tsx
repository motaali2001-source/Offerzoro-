import Link from "next/link"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"

interface TopPerformersTableProps {
  data: Array<{
    id: number
    name: string
    email?: string
    value: number
    secondary: string
  }>
  type: "affiliate" | "offer"
}

export function TopPerformersTable({ data, type }: TopPerformersTableProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center text-muted-foreground">
        No {type}s yet. Create your first {type} to see top performers.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {data.map((item, index) => (
        <Link
          key={item.id}
          href={`/dashboard/${type}s/${item.id}`}
          className="flex items-center gap-4 rounded-lg p-2 transition-colors hover:bg-muted/50"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-medium">
            {index + 1}
          </div>
          <Avatar className="h-9 w-9">
            <AvatarFallback className="bg-primary/10 text-primary text-xs">
              {item.name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{item.name}</p>
            <p className="text-xs text-muted-foreground">{item.secondary}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold">${item.value.toLocaleString()}</p>
          </div>
        </Link>
      ))}
    </div>
  )
}
