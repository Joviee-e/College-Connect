//frontend/components/notes-page-layout.tsx
"use client"

import { useEffect, useState } from "react"
import { API_BASE_URL } from "@/lib/api"
import { auth } from "@/lib/firebase"
import NotesFeeedContent from "./notes-feed"
import SyllabusTrackingPanel from "./syllabus-tracking-panel"

/**
 * Notes page layout with 70/30 split:
 * - LEFT (70%): Scrollable notes feed
 * - RIGHT (30%): Sticky syllabus tracking panel (students only)
 */
export default function NotesPageLayout() {
  const [isStudent, setIsStudent] = useState(false)

  useEffect(() => {
    const hydrateFromLocal = () => {
      const raw = localStorage.getItem("user")
      if (!raw) {
        return
      }
      try {
        const parsed = JSON.parse(raw)
        const nextIsStudent = (parsed?.role || "").toLowerCase() === "student"
        if (nextIsStudent) setIsStudent(true)
      } catch {
        // no-op
      }
    }

    const hydrateFromBackend = async () => {
      try {
        const token =
          (await auth.currentUser?.getIdToken().catch(() => null)) ||
          localStorage.getItem("authToken")
        if (!token) return

        const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) return
        const profile = await res.json()
        const nextIsStudent = (profile?.role || "").toLowerCase() === "student"
        setIsStudent(nextIsStudent)
      } catch {
        // fallback is local profile only
      }
    }

    hydrateFromLocal()
    hydrateFromBackend()

    const onProfileUpdated = () => {
      hydrateFromLocal()
      void hydrateFromBackend()
    }
    window.addEventListener("user-profile-updated", onProfileUpdated as EventListener)
    return () => window.removeEventListener("user-profile-updated", onProfileUpdated as EventListener)
  }, [])

  return (
    <div className="flex h-[calc(100vh-64px)] gap-4 overflow-hidden bg-background">
      <div className={`${isStudent ? "flex-[0.7]" : "flex-1"} min-w-0 h-full`}>
        <NotesFeeedContent />
      </div>

      {isStudent && (
        <div className="flex-[0.3] min-w-[300px] max-w-[420px] border-l border-border pl-4 h-full overflow-y-auto">
          <SyllabusTrackingPanel className="sticky top-4" />
        </div>
      )}
    </div>
  )
}
