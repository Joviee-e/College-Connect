"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import AdminDashboard from "@/components/admin-dashboard"
import { auth } from "@/lib/firebase"
import { Loader2 } from "lucide-react"
import { useAuthReady } from "@/lib/useAuthReady"

import { API_BASE_URL } from "@/lib/api"
export default function AdminPage() {
  const router = useRouter()
  const ready = useAuthReady()
  const [isChecking, setIsChecking] = useState(true)
  const [isAuthorized, setIsAuthorized] = useState(false)

  useEffect(() => {
    if (!ready) return

    const checkAdminAccess = async () => {
      try {
        const user = auth.currentUser
        if (!user) {
          router.replace("/login")
          return
        }

        const token = await user.getIdToken()
        const API = API_BASE_URL

        // Check user role from backend
        const res = await fetch(`${API}/api/auth/me`, {
          headers: { Authorization: token },
        })

        if (res.ok) {
          const data = await res.json()
          // Allow admin or teacher roles
          if (data.role === "admin" || data.role === "teacher") {
            setIsAuthorized(true)
            localStorage.setItem("adminMode", "true")
          } else {
            router.replace("/notes")
          }
        } else {
          router.replace("/login")
        }
      } catch (error) {
        console.error("Error checking admin access:", error)
        router.replace("/login")
      } finally {
        setIsChecking(false)
      }
    }

    checkAdminAccess()
  }, [router, ready])

  if (isChecking) {
    return (
      <div className="h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground">Checking permissions...</p>
        </div>
      </div>
    )
  }

  if (!isAuthorized) {
    return null
  }

  return (
    <div className="h-screen bg-background">
      <AdminDashboard
        onSwitchToUserMode={() => {
          // switch to user dashboard
          localStorage.setItem("adminMode", "false")
          router.replace("/notes")
        }}
        onLogout={() => {
          localStorage.removeItem("user")
          localStorage.removeItem("adminMode")
          document.cookie = "authToken=; path=/; max-age=0"
          router.replace("/login")
        }}
      />
    </div>
  )
}
