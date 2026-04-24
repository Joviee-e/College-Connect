"use client"

import { useState, useRef, useEffect } from "react"
import { LogOut, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import UserAvatar from "./user-avatar"

interface AdminProfileMenuProps {
  onSwitchToUserMode: () => void
  onLogout: () => void
}

export default function AdminProfileMenu({ onSwitchToUserMode, onLogout }: AdminProfileMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside)
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isOpen])

  const [username, setUsername] = useState("Admin")

useEffect(() => {
  const hydrate = () => {
    if (typeof window === "undefined") return
    const userData = localStorage.getItem("user")
    if (!userData) return
    try {
      const user = JSON.parse(userData)
      setUsername(user.name || user.email?.split("@")[0] || "Admin")
    } catch (e) {
      console.error("Failed to parse admin user", e)
    }
  }

  hydrate()
  const onProfileUpdated = () => hydrate()
  window.addEventListener("user-profile-updated", onProfileUpdated as EventListener)

  return () => {
    window.removeEventListener("user-profile-updated", onProfileUpdated as EventListener)
  }
}, [])


  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 p-3 rounded-lg hover:bg-secondary/50 transition-colors w-full"
      >
        <UserAvatar name={username} size="sm" />
        <div className="flex-1 text-left">
          <p className="text-sm font-medium text-foreground">{username}</p>
          <p className="text-xs text-muted-foreground">Admin Mode</p>
        </div>
      </button>

      {isOpen && (
        <div className="absolute bottom-full left-0 mb-2 w-64 bg-card border border-border rounded-lg shadow-lg overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="p-2">
            <Button
              onClick={() => {
                setIsOpen(false)
                onSwitchToUserMode()
              }}
              variant="ghost"
              className="w-full justify-start text-sm"
            >
              <User className="w-4 h-4 mr-3" />
              Switch to User Mode
            </Button>

            <Button
              onClick={() => {
                setIsOpen(false)
                onLogout()
              }}
              variant="ghost"
              className="w-full justify-start text-sm text-red-500 hover:text-red-500 hover:bg-red-500/10"
            >
              <LogOut className="w-4 h-4 mr-3" />
              Logout
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
