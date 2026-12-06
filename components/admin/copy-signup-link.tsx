"use client"

import { useState } from "react"
import { Check, Link2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

/** Publishers join through the public sign-up page; this copies its link to share. */
export function CopySignUpLink({ variant = "default" }: { variant?: "default" | "white" | "outline" }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant={variant}
      onClick={async () => {
        const url = `${window.location.origin}/sign-up`
        try {
          await navigator.clipboard.writeText(url)
          setCopied(true)
          toast.success("Sign-up link copied", { description: url })
          setTimeout(() => setCopied(false), 2000)
        } catch {
          toast.message("Share this link", { description: url })
        }
      }}
    >
      {copied ? <Check /> : <Link2 />} Copy sign-up link
    </Button>
  )
}
