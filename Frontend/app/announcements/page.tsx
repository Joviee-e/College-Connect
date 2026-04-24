"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useEffect, useState } from "react"
import { API_BASE_URL } from "@/lib/api"
import { auth } from "@/lib/firebase"

interface Announcement {
  id: string
  title?: string
  content?: string
  message?: string
  teacherName?: string
  department?: string
  createdAt?: string
}

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])

  useEffect(() => {
    fetchAnnouncements()
  }, [])

  const fetchAnnouncements = async () => {
    try {
      const token =
        (await auth.currentUser?.getIdToken().catch(() => null)) ||
        localStorage.getItem("authToken")
      if (!token) return

      const res = await fetch(`${API_BASE_URL}/api/teacher/announcements`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      if (!res.ok) return
      const data = await res.json()
      const items = Array.isArray(data?.announcements) ? data.announcements : []
      setAnnouncements(
        items.map((d: any) => ({
          id: d.id,
          title: d.title || "",
          content: d.content || "",
          message: d.message || d.content || "",
          teacherName: d.teacherName || "",
          department: d.department || "",
          createdAt: typeof d.createdAt === "string" ? d.createdAt : "",
        }))
      )
    } catch (e) {
      console.error(e)
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Announcements</h1>
        <Badge variant="secondary">{announcements.length} Total</Badge>
      </div>

      {announcements.map((a) => (
        <Card
          key={a.id}
          className={`p-5 ${"border-border"}`}
        >
          <div className="flex justify-between items-start mb-2">
            <h2 className="font-semibold text-lg flex items-center gap-2">
              {a.title || (a.teacherName ? `${a.teacherName}` : "Department Announcement")}
            </h2>
            <span className="text-xs text-muted-foreground">
              {a.createdAt ? new Date(a.createdAt).toLocaleDateString() : ""}
            </span>
          </div>

          <p className="text-sm text-muted-foreground">{a.message || a.content || ""}</p>
        </Card>
      ))}
    </div>
  )
}
