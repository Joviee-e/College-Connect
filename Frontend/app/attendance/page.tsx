"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import SmartAttendanceTracker from "@/components/SmartAttendanceTracker"

export default function AttendancePage() {
  const router = useRouter()
  const [allowed, setAllowed] = useState(false)

  useEffect(() => {
    const raw = localStorage.getItem("user")
    if (!raw) {
      router.replace("/login")
      return
    }

    try {
      const user = JSON.parse(raw)
      const role = user?.role
      if (role === "teacher" || role === "admin") {
        const adminMode = localStorage.getItem("adminMode") === "true"
        router.replace(adminMode || role === "admin" ? "/admin" : "/notes")
        return
      }
      setAllowed(true)
    } catch {
      router.replace("/login")
    }
  }, [router])

  if (!allowed) return null

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <SmartAttendanceTracker />
    </div>
  )
}
