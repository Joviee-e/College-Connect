"use client"

import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Menu } from "lucide-react"
import { auth } from "@/services/firebase"
import { onIdTokenChanged, signOut } from "firebase/auth"

import LeftNav from "@/components/left-nav"
import SettingsPanel from "@/components/settings-panel"
import ProfileMenu from "@/components/profile-menu"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { useCurrentUserPresence } from "@/hooks/use-presence"

import { API_BASE_URL } from "@/lib/api"
export default function RootLayoutClient({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const API = API_BASE_URL

  const [mounted, setMounted] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [isCheckingAccess, setIsCheckingAccess] = useState(true)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const [isAdminMode, setIsAdminMode] = useState(false)
  useCurrentUserPresence()

  const isAuthPage =
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/verify-otp"

  const isSetupPage = pathname === "/student/setup" || pathname === "/teacher/setup"

  useEffect(() => {
    const unsub = onIdTokenChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        localStorage.removeItem("authToken")
        document.cookie = "authToken=; path=/; max-age=0; SameSite=Lax"
        return
      }
      try {
        const freshToken = await firebaseUser.getIdToken(true)
        localStorage.setItem("authToken", freshToken)
        document.cookie = `authToken=${freshToken}; path=/; SameSite=Lax`
      } catch (error) {
        console.error("Failed to sync auth token:", error)
      }
    })

    return () => {
      unsub()
    }
  }, [])

  useEffect(() => {
    let active = true

    const checkAccess = async () => {
      setMounted(true)
      setIsCheckingAccess(true)

      const token = auth.currentUser
        ? await auth.currentUser.getIdToken(true).catch(() => localStorage.getItem("authToken"))
        : localStorage.getItem("authToken")
      const userRaw = localStorage.getItem("user")
      const username = localStorage.getItem("username")
      const admin = localStorage.getItem("adminMode") === "true"

      setIsAdminMode(admin)

      if (isAuthPage) {
        if (active) setIsCheckingAccess(false)
        return
      }

      if (!token && !userRaw && !username) {
        router.replace("/register")
        if (active) setIsCheckingAccess(false)
        return
      }

      if (!token) {
        if (active) setIsCheckingAccess(false)
        return
      }

      try {
        const res = await fetch(`${API}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (!res.ok) {
          router.replace("/login")
          return
        }

        const profile = await res.json()
        localStorage.setItem("user", JSON.stringify(profile))
        document.cookie = `userRole=${profile.role || ""}; path=/; SameSite=Lax`
        document.cookie = `profileComplete=${profile.profileComplete ? "true" : "false"}; path=/; SameSite=Lax`

        if (profile.role === "student" && !profile.profileComplete && pathname !== "/student/setup") {
          router.replace("/student/setup")
          return
        }

        if ((profile.role === "teacher" || profile.role === "admin") && !profile.profileComplete && pathname !== "/teacher/setup") {
          router.replace("/teacher/setup")
          return
        }

        if (profile.role === "student" && profile.profileComplete && pathname === "/student/setup") {
          router.replace("/notes")
          return
        }

        if ((profile.role === "teacher" || profile.role === "admin") && profile.profileComplete && pathname === "/teacher/setup") {
          router.replace(admin ? "/admin" : "/notes")
          return
        }

        if (profile.role !== "student" && pathname === "/student/setup") {
          router.replace("/notes")
          return
        }

        if (profile.role === "student" && pathname === "/teacher/setup") {
          router.replace("/notes")
          return
        }
      } catch (error) {
        console.error("Access guard failed:", error)
      } finally {
        if (active) setIsCheckingAccess(false)
      }
    }

    checkAccess()
    return () => {
      active = false
    }
  }, [API, isAuthPage, pathname, router])

  if (!mounted) return null

  if (!isAuthPage && isCheckingAccess) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 border-2 border-muted-foreground/30 border-t-muted-foreground rounded-full animate-spin" />
      </div>
    )
  }

  if (isAuthPage) {
    return <div className="bg-background">{children}</div>
  }

  const hideNav =
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    isSetupPage ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/superadmin")

  return (
    <div className="h-dvh flex bg-background overflow-hidden">
      {!hideNav && (
        <>
          <header className="md:hidden fixed top-0 inset-x-0 h-14 border-b border-border bg-background/95 backdrop-blur-sm z-30 flex items-center px-3">
            <Button variant="ghost" size="icon" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation">
              <Menu className="w-5 h-5" />
            </Button>
            <p className="ml-2 font-semibold">College Connect</p>
          </header>

          <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
            <SheetContent side="left" className="p-0 w-[85vw] max-w-[20rem]">
              <LeftNav
                onOpenProfileMenu={() => setShowProfileMenu(true)}
                onNavigate={() => setMobileNavOpen(false)}
              />
            </SheetContent>
          </Sheet>

          <div className="hidden md:flex">
            <LeftNav
              onOpenProfileMenu={() => setShowProfileMenu(true)}
            />
          </div>
        </>
      )}

      <main className={`flex-1 min-w-0 overflow-y-auto overflow-x-hidden ${hideNav ? "" : "pt-14 md:pt-0"}`}>{children}</main>

      {showSettings && (
        <SettingsPanel onClose={() => setShowSettings(false)} />
      )}

      {showProfileMenu && (
        <ProfileMenu
          onClose={() => setShowProfileMenu(false)}
          onOpenSettings={() => {
            setShowSettings(true)
            setShowProfileMenu(false)
          }}
          onLogout={() => {
            signOut(auth).catch((error) => {
              console.error("Firebase sign out failed:", error)
            })
            localStorage.clear()
            document.cookie = "authToken=; path=/; max-age=0; SameSite=Lax"
            document.cookie = "userRole=; path=/; max-age=0; SameSite=Lax"
            document.cookie = "profileComplete=; path=/; max-age=0; SameSite=Lax"
            router.push("/login")
          }}
        />
      )}
    </div>
  )
}
