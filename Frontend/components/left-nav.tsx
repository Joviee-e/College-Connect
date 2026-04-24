"use client"

import { Home, Compass, MessageCircle, FileText, Users, Database, LayoutDashboard, ChevronLeft, ChevronRight, Moon, Sun, CalendarCheck2, Megaphone } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import UserAvatar from "./user-avatar"
import { Button } from "@/components/ui/button"
import { useState, useEffect } from "react"
import { cn } from "@/lib/utils"
import { useTheme } from "./theme-provider"
import { Badge } from "@/components/ui/badge"
import Image from "next/image"
import { useAuth } from "@/hooks/use-auth"

import { API_BASE_URL } from "@/lib/api"
interface LeftNavProps {
  onOpenProfileMenu: () => void
  onNavigate?: () => void
}

export default function LeftNav({ onOpenProfileMenu, onNavigate }: LeftNavProps) {
  const API = API_BASE_URL
  const router = useRouter()
  const pathname = usePathname()
  const { user } = useAuth()
  const [isCollapsed, setIsCollapsed] = useState(false)
  const { theme, toggleTheme } = useTheme()
  const [userName, setUserName] = useState("User")
  const [userEmail, setUserEmail] = useState("")
  const [role, setRole] = useState<string>("student")
  const [isClassTeacher, setIsClassTeacher] = useState(false)
  const [dmUnreadConversations, setDmUnreadConversations] = useState(0)
  const [groupUnreadConversations, setGroupUnreadConversations] = useState(0)

  const [avatar, setAvatar] = useState<string | undefined>(undefined);

  useEffect(() => {
    const hydrateUser = () => {
      const userData = localStorage.getItem("user")
      if (!userData) return
      try {
        const parsed = JSON.parse(userData)
        setUserName(parsed.name || parsed.email?.split("@")[0] || "User")
        setUserEmail(parsed.email || "")
        setAvatar(parsed.avatar || parsed.photoURL || undefined)
        setRole(parsed.role || "student")
        setIsClassTeacher(parsed.isClassTeacher === true)
      } catch (e) {
        console.error("Error parsing user data:", e)
      }
    }

    hydrateUser()

    const onProfileUpdated = () => hydrateUser()
    window.addEventListener("user-profile-updated", onProfileUpdated as EventListener)

    return () => {
      window.removeEventListener("user-profile-updated", onProfileUpdated as EventListener)
    }
  }, [])

  useEffect(() => {
    const fetchLatestUserProfile = async () => {
      const raw = localStorage.getItem("user")
      let localUser: any = {}
      try {
        localUser = raw ? JSON.parse(raw) : {}
      } catch {
        localUser = {}
      }

      const uid = user?.uid || localUser?.uid || localUser?.id
      if (!uid) return

      const token = user
        ? await user.getIdToken().catch(() => null)
        : localStorage.getItem("authToken")

      let merged: any = { ...localUser }

      if (token) {
        try {
          const res = await fetch(`${API}/api/user/profile`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          if (res.ok) {
            const serverProfile = await res.json()
            merged = { ...merged, ...serverProfile }
          }
        } catch {
          // ignore and try Firestore fallback
        }
      }

      const nextName =
        merged?.name ||
        merged?.displayName ||
        merged?.username ||
        merged?.email?.split("@")[0] ||
        "User"
      const nextEmail = merged?.email || ""
      const nextAvatar = merged?.avatar || merged?.photoURL || undefined
      const nextRole = merged?.role || "student"
      const nextIsClassTeacher = merged?.isClassTeacher === true

      setUserName(nextName)
      setUserEmail(nextEmail)
      setAvatar(nextAvatar)
      setRole(nextRole)
      setIsClassTeacher(nextIsClassTeacher)

      localStorage.setItem("user", JSON.stringify(merged))
      window.dispatchEvent(new CustomEvent("user-profile-updated", { detail: merged }))
    }

    fetchLatestUserProfile()
  }, [API, user])

  const isActive = (path: string) => pathname.startsWith(path)

  useEffect(() => {
    setDmUnreadConversations(0)
    setGroupUnreadConversations(0)
  }, [])

  const navItems = [
    { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard", badge: 0 },
    { icon: CalendarCheck2, label: "Attendance", path: "/attendance", badge: 0 },
    { icon: Megaphone, label: "Announcements", path: "/announcements", badge: 0 },
    { icon: FileText, label: "Notes", path: "/notes", badge: 0 },
    { icon: Home, label: "Groups", path: "/groups", badge: groupUnreadConversations },
    { icon: Compass, label: "Discover", path: "/discover", badge: 0 },
    { icon: MessageCircle, label: "Messages", path: "/dms", badge: dmUnreadConversations },
    { icon: Users, label: "Clubs", path: "/clubs", badge: 0 },
    { icon: Database, label: "Archive", path: "/archive", badge: 0 },
  ].filter((item) => {
    if (item.path === "/attendance" && (role === "teacher" || role === "admin")) {
      return false
    }
    if (item.path === "/announcements" && role === "teacher" && !isClassTeacher) {
      return false
    }
    return true
  })

  return (
    <div
      className={cn(
        "bg-sidebar border-r border-sidebar-border flex flex-col transition-all duration-300 relative",
        isCollapsed ? "w-16" : "w-64"
      )}
    >
      {/* Collapse Toggle */}
      <Button
        variant="ghost"
        size="icon"
        className="absolute -right-3 top-6 w-6 h-6 rounded-full bg-border shadow-md z-10 hidden md:flex"
        onClick={() => setIsCollapsed(!isCollapsed)}
      >
        {isCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </Button>

      {/* Logo */}
      <div className="p-4 flex items-center justify-center">
        <div
          className="w-10 h-10 flex items-center justify-center cursor-pointer shrink-0"
          onClick={() => {
            router.push("/")
            onNavigate?.()
          }}
        >
          <Image
            src="/college-logo.png"
            alt="College Logo"
            width={40}
            height={40}
            className="object-contain"
          />
        </div>

        {!isCollapsed && (
          <span className="ml-3 font-bold text-lg text-sidebar-foreground truncate">
            College Connect
          </span>
        )}
      </div>

      {/* Nav Items */}
      <div className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <Button
              key={item.path}
              variant="ghost"
              className={cn(
                "w-full justify-start rounded-xl transition-all duration-150",
                isCollapsed ? "px-2 justify-center" : "px-4",
                isActive(item.path)
                  ? "bg-sidebar-accent text-sidebar-foreground font-semibold ring-1 ring-sidebar-border/70 shadow-sm"
                  : "text-sidebar-foreground/90 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground"
              )}
              onClick={() => {
                router.push(item.path)
                onNavigate?.()
              }}
              title={isCollapsed ? item.label : undefined}
            >
              <Icon className={cn("w-5 h-5 shrink-0", !isCollapsed && "mr-3")} />
              {!isCollapsed && (
                <span className="flex-1 text-left truncate">{item.label}</span>
              )}
              {!isCollapsed && item.badge > 0 && (
                <Badge variant="destructive" className="ml-auto h-5 w-5 flex items-center justify-center p-0 text-[10px]">
                  {item.label === "Groups" && item.badge > 9 ? "9+" : item.badge}
                </Badge>
              )}
              {isCollapsed && item.badge > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-destructive rounded-full" />
              )}
            </Button>
          )
        })}
      </div>



      {/* Footer */}
      <div className="p-4 border-t border-sidebar-border space-y-2">
        {/* Theme Toggle */}
        <Button
          variant="ghost"
          className={cn(
            "w-full justify-start rounded-xl hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
            isCollapsed ? "px-2 justify-center" : "px-4"
          )}
          onClick={() => {
            toggleTheme()
            onNavigate?.()
          }}
          title="Toggle Theme"
        >
          {theme === "dark" ? <Sun className={cn("w-5 h-5", !isCollapsed && "mr-3")} /> : <Moon className={cn("w-5 h-5", !isCollapsed && "mr-3")} />}
          {!isCollapsed && <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>}
        </Button>

        {/* Profile / Logout */}
        <Button
          variant="ghost"
          className={cn(
            "w-full justify-start rounded-xl hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
            isCollapsed ? "px-0 justify-center h-auto py-2" : "px-2 h-auto py-2"
          )}
          onClick={() => {
            onOpenProfileMenu()
            onNavigate?.()
          }}
        >
          <UserAvatar
            name={userName}
            avatar={avatar}
            size="sm"
            showStatus
            status="online"
          />
          {!isCollapsed && (
            <div className="ml-3 text-left overflow-hidden">
              <p className="text-sm font-medium truncate">{userName}</p>
              <p className="text-xs text-muted-foreground truncate">View Profile</p>
            </div>
          )}
        </Button>
      </div>
    </div>
  )
}
