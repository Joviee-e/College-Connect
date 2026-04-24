"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Menu } from "lucide-react"
import SuperadminSidebar from "@/components/superadmin-sidebar"
import { API_BASE_URL } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent } from "@/components/ui/sheet"

export default function SuperadminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const [isChecking, setIsChecking] = useState(true)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  useEffect(() => {
    let active = true

    const verifyRole = async () => {
      const token = localStorage.getItem("authToken")

      if (!token) {
        router.replace("/login")
        if (active) setIsChecking(false)
        return
      }

      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (!res.ok) {
          router.replace("/login")
          return
        }

        const user = await res.json()
        if (user?.role !== "superadmin") {
          router.replace("/")
          return
        }
      } catch (error) {
        console.error("Failed to validate superadmin access:", error)
        router.replace("/")
      } finally {
        if (active) setIsChecking(false)
      }
    }

    verifyRole()

    return () => {
      active = false
    }
  }, [router])

  if (isChecking) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 border-2 border-muted-foreground/30 border-t-muted-foreground rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="h-dvh flex bg-background overflow-hidden">
      <header className="md:hidden fixed top-0 inset-x-0 h-14 border-b border-border bg-background/95 backdrop-blur-sm z-30 flex items-center px-3">
        <Button variant="ghost" size="icon" onClick={() => setMobileSidebarOpen(true)} aria-label="Open navigation">
          <Menu className="w-5 h-5" />
        </Button>
        <p className="ml-2 font-semibold">Super Admin</p>
      </header>

      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent side="left" className="p-0 w-[85vw] max-w-[20rem]">
          <SuperadminSidebar onNavigate={() => setMobileSidebarOpen(false)} />
        </SheetContent>
      </Sheet>

      <SuperadminSidebar className="hidden md:flex" />
      <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden pt-14 md:pt-0">{children}</main>
    </div>
  )
}
