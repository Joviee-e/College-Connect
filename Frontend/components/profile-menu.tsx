"use client"
// components/profile-menu.tsx


import { Settings, LogOut, Shield } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import UserAvatar from "./user-avatar"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"

interface ProfileMenuProps {
  onClose: () => void
  onOpenSettings: () => void
  onLogout: () => void
}

export default function ProfileMenu({ onClose, onOpenSettings, onLogout }: ProfileMenuProps) {
  const [userName, setUserName] = useState("User")
  const [userEmail, setUserEmail] = useState("")
  const [username, setUsername] = useState("")
  const [role, setRole] = useState<string | null>(null)
  const router = useRouter()

  const [avatar, setAvatar] = useState<string | undefined>(undefined);

  useEffect(() => {
    const hydrateUser = () => {
      const userData = localStorage.getItem("user")
      if (!userData) return
      try {
        const parsed = JSON.parse(userData)
        setUserName(parsed.name || parsed.email?.split("@")[0] || "User")
        setUserEmail(parsed.email || "")
        setUsername(parsed.email?.split("@")[0] || parsed.username || "")
        setRole(parsed.role || null)
        setAvatar(parsed.avatar || parsed.photoURL || undefined)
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

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />

      {/* Menu */}
      <Card className="fixed bottom-20 left-4 w-[calc(100%-2rem)] max-w-xs bg-card border-border shadow-xl z-50 p-2">
        <div className="p-3 border-b border-border mb-2">
          <div className="flex items-center gap-3">
            <UserAvatar name={userName} avatar={avatar} size="md" showStatus status="online" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-foreground truncate">{userName}</p>
              <p className="text-xs text-muted-foreground">@{username}</p>
            </div>
          </div>
        </div>

        <div className="space-y-1">
          {(role === "teacher" || role === "admin") && (
            <Button
              variant="ghost"
              className="w-full justify-start text-foreground hover:bg-secondary"
              onClick={() => {
                onClose()
                router.push("/admin")
              }}
            >
              <Shield className="w-4 h-4 mr-3" />
              Admin Dashboard
            </Button>
          )}

          {role === "superadmin" && (
            <Button
              variant="ghost"
              className="w-full justify-start text-foreground hover:bg-secondary"
              onClick={() => {
                onClose()
                router.push("/superadmin")
              }}
            >
              <Shield className="w-4 h-4 mr-3" />
              Super Admin Panel
            </Button>
          )}

          <Button
            variant="ghost"
            className="w-full justify-start text-foreground hover:bg-secondary"
            onClick={() => {
              onOpenSettings()
              onClose()
            }}
          >
            <Settings className="w-4 h-4 mr-3" />
            Settings
          </Button>

          <div className="border-t border-border my-2" />

          <Button
            variant="ghost"
            className="w-full justify-start text-red-500 hover:bg-red-500/10"
            onClick={() => {
              onLogout()
              onClose()
            }}
          >
            <LogOut className="w-4 h-4 mr-3" />
            Logout
          </Button>
        </div>
      </Card>
    </>
  )
}
