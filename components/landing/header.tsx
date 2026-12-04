"use client"

import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
import { Menu, X, FileText, Users, BarChart3, LogIn, UserPlus, Home, Sparkles } from "lucide-react"

const navLinks = [
  { href: "/docs", label: "Docs", icon: FileText },
  { href: "#features", label: "Features", icon: Sparkles },
  { href: "#how-it-works", label: "How It Works", icon: BarChart3 },
  { href: "/publisher", label: "Publishers", icon: Users },
]

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-brand-400 to-brand-600">
            <OfferZoroLogo className="h-5 w-5 text-white" />
          </div>
          <span className="text-xl font-bold">
            <span className="text-brand-500">Aff</span>
            <span className="text-foreground">ike</span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-8 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          <Link href="/sign-in">
            <Button variant="ghost" className="text-muted-foreground hover:text-foreground">
              Log in
            </Button>
          </Link>
          <Link href="/sign-up">
            <Button className="bg-gradient-to-r from-brand-400 to-brand-600 hover:from-brand-600 hover:to-brand-700 text-white border-0">
              Get Started
            </Button>
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <Link href="/sign-up">
            <Button size="sm" className="bg-gradient-to-r from-brand-400 to-brand-600 hover:from-brand-600 hover:to-brand-700 text-white border-0">
              Get Started
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-label="Toggle menu"
          >
            {isMenuOpen ? <X className="h-6 w-6 text-muted-foreground" /> : <Menu className="h-6 w-6 text-muted-foreground" />}
          </Button>
        </div>
      </div>

      {/* Mobile Navigation */}
      {isMenuOpen && (
        <div className="border-t border-border bg-background md:hidden shadow-lg">
          <nav className="flex flex-col p-4 space-y-1">
            <Link
              href="/"
              className="flex items-center gap-3 px-4 py-3 text-foreground hover:bg-muted rounded-lg transition-colors"
              onClick={() => setIsMenuOpen(false)}
            >
              <Home className="h-5 w-5 text-brand-500" />
              <span className="font-medium">Home</span>
            </Link>
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center gap-3 px-4 py-3 text-foreground hover:bg-muted rounded-lg transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                <link.icon className="h-5 w-5 text-brand-500" />
                <span className="font-medium">{link.label}</span>
              </Link>
            ))}
            
            <div className="border-t border-border my-2 pt-2">
              <Link
                href="/sign-in"
                className="flex items-center gap-3 px-4 py-3 text-foreground hover:bg-muted rounded-lg transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                <LogIn className="h-5 w-5 text-brand-500" />
                <span className="font-medium">Log in</span>
              </Link>
              <Link
                href="/sign-up"
                className="flex items-center gap-3 px-4 py-3 text-white bg-gradient-to-r from-brand-400 to-brand-600 rounded-lg transition-colors mt-2"
                onClick={() => setIsMenuOpen(false)}
              >
                <UserPlus className="h-5 w-5" />
                <span className="font-medium">Get Started</span>
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
