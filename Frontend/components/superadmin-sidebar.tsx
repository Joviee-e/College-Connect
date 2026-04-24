"use client"

import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { ArrowLeft, LayoutDashboard, Megaphone, Users } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import Image from "next/image"

const primaryNavItems = [
  {
    icon: LayoutDashboard,
    label: "Overview",
    href: "/superadmin",
    tab: "overview",
  },
  {
    icon: Users,
    label: "Teacher Management",
    href: "/superadmin?tab=teachers",
    tab: "teachers",
  },
  {
    icon: Megaphone,
    label: "Announcements",
    href: "/superadmin?tab=announcements",
    tab: "announcements",
  },
]

interface SuperadminSidebarProps {
  onNavigate?: () => void
  className?: string
}

export default function SuperadminSidebar({ onNavigate, className }: SuperadminSidebarProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const activeTab = searchParams.get("tab") || "overview"

  return (
    <aside className={cn("w-64 border-r border-sidebar-border bg-sidebar flex flex-col", className)}>
      <div className="p-4 flex items-center">
        <div className="w-10 h-10 flex items-center justify-center">
          <Image
            src="/college-logo.png"
            alt="College Logo"
            width={40}
            height={40}
            className="object-contain"
          />
        </div>
        <div className="ml-3">
          <p className="text-sm text-muted-foreground">Control Panel</p>
          <p className="font-semibold text-sidebar-foreground">Super Admin</p>
        </div>
      </div>

      <div className="px-2 py-2 space-y-1">
        {primaryNavItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === "/superadmin" && activeTab === item.tab

          return (
            <Button
              asChild
              key={item.href}
              variant="ghost"
              className={cn(
                "w-full justify-start px-4 rounded-xl transition-all duration-150",
                isActive
                  ? "bg-sidebar-accent text-sidebar-foreground font-semibold ring-1 ring-sidebar-border/70 shadow-sm"
                  : "text-sidebar-foreground/90 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground"
              )}
            >
              <Link href={item.href} onClick={() => onNavigate?.()}>
                <Icon className="w-5 h-5 mr-3" />
                <span>{item.label}</span>
              </Link>
            </Button>
          )
        })}
      </div>



      <div className="mt-auto p-4 border-t border-sidebar-border">
        <Button asChild variant="outline" className="w-full justify-start">
          <Link href="/dashboard" onClick={() => onNavigate?.()}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Link>
        </Button>
      </div>
    </aside>
  )
}
