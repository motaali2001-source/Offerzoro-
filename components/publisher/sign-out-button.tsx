"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { authClient } from "@/lib/auth-client"

export function SignOutButton({ className, showLabel = false }: { className?: string; showLabel?: boolean } = {}) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  async function handleSignOut() {
    setLoading(true)
    try {
      await authClient.signOut()
      router.push("/")
      router.refresh()
    } catch (error) {
      console.error("Sign out error:", error)
      // Force redirect even on error
      window.location.href = "/"
    }
  }

  return (
    <Button 
      variant="ghost" 
      size="sm" 
      className={cn("gap-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100", className)} 
      onClick={handleSignOut}
      disabled={loading}
    >
      <LogOut className="h-4 w-4" />
      <span className={showLabel ? "" : "hidden sm:inline"}>{loading ? "Signing out..." : "Sign out"}</span>
    </Button>
  )
}
