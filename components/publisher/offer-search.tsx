"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

export function PublisherOfferSearch() {
  const [query, setQuery] = useState("")
  const router = useRouter()

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (query.trim()) {
      router.push(`/publisher/offers?search=${encodeURIComponent(query.trim())}`)
    } else {
      router.push("/publisher/offers")
    }
  }

  return (
    <form onSubmit={handleSearch} className="flex w-full items-center gap-2 sm:w-auto">
      <div className="relative min-w-0 flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search offers..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full pl-9 sm:w-48 xl:w-64"
        />
      </div>
      <Button type="submit" size="sm">
        Search
      </Button>
    </form>
  )
}
