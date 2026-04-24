"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/hooks/use-auth"
import { Bell, Loader2, AlertCircle } from "lucide-react"
import UserAvatar from "./user-avatar"
import { formatDistanceToNow } from "date-fns"

interface Announcement {
  id: string
  teacherId: string
  teacherName: string
  message: string
  department: string
  year: string
  division: string
  createdAt: string
}

interface AnnouncementsFeedProps {
  maxHeight?: string
}

export default function AnnouncementsFeed({
  maxHeight = "max-h-[400px]",
}: AnnouncementsFeedProps) {
  const { user } = useAuth()
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    const fetchAnnouncements = async () => {
      if (!user) return

      try {
        const token = await user.getIdToken()
        const res = await fetch("/api/teacher/announcements", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (!res.ok) {
          if (res.status === 404) {
            setAnnouncements([])
            return
          }
          throw new Error("Failed to load announcements")
        }

        const data = await res.json()
        setAnnouncements(data.announcements || [])
      } catch (err) {
        console.error("Error fetching announcements:", err)
        setError(err instanceof Error ? err.message : "Failed to load announcements")
      } finally {
        setLoading(false)
      }
    }

    fetchAnnouncements()
  }, [user])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex gap-2 p-3 bg-amber-50 border border-amber-200 rounded-md text-sm text-amber-700">
        <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <span>{error}</span>
      </div>
    )
  }

  if (announcements.length === 0) {
    return (
      <div className="text-center py-8">
        <Bell className="w-12 h-12 mx-auto text-muted-foreground/30 mb-2" />
        <p className="text-sm text-muted-foreground">No announcements yet</p>
      </div>
    )
  }

  return (
    <div className={`${maxHeight} overflow-y-auto space-y-3`}>
      {announcements.map((announcement) => (
        <div
          key={announcement.id}
          className="p-3 border rounded-lg bg-card hover:bg-card/50 transition-colors"
        >
          <div className="flex gap-3">
            <UserAvatar
              name={announcement.teacherName}
              size="sm"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-sm">{announcement.teacherName}</p>
                  <p className="text-xs text-muted-foreground">
                    {announcement.year} {announcement.division} •{" "}
                    {announcement.createdAt
                      ? formatDistanceToNow(new Date(announcement.createdAt), {
                          addSuffix: true,
                        })
                      : "Just now"}
                  </p>
                </div>
              </div>
              <p className="text-sm mt-2 text-foreground leading-relaxed">
                {announcement.message}
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
