"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { BellRing, Building2, Megaphone, Users } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { API_BASE_URL } from "@/lib/api"

interface Teacher {
  uid: string
  name?: string
  email?: string
  department?: string
  subjects?: string[]
}

interface Announcement {
  id: string
  title?: string
  content?: string
  target?: string
  authorId?: string
  createdAt?: unknown
}

const CHART_COLORS = [
  "#2563eb",
  "#16a34a",
  "#ea580c",
  "#7c3aed",
  "#0891b2",
  "#dc2626",
]

const parseTimestampMs = (value: unknown): number | null => {
  if (!value) return null

  if (typeof value === "number") {
    return value < 1_000_000_000_000 ? value * 1000 : value
  }

  if (typeof value === "string") {
    const parsed = Date.parse(value)
    return Number.isNaN(parsed) ? null : parsed
  }

  if (typeof value === "object") {
    const maybeTimestamp = value as {
      toDate?: () => Date
      seconds?: number
      _seconds?: number
    }

    if (typeof maybeTimestamp.toDate === "function") {
      return maybeTimestamp.toDate().getTime()
    }

    if (typeof maybeTimestamp.seconds === "number") {
      return maybeTimestamp.seconds * 1000
    }

    if (typeof maybeTimestamp._seconds === "number") {
      return maybeTimestamp._seconds * 1000
    }
  }

  return null
}

const formatDateTime = (value: unknown): string => {
  const ts = parseTimestampMs(value)
  if (!ts) return "Unknown time"
  return new Date(ts).toLocaleString()
}

const getContentPreview = (text?: string): string => {
  if (!text) return "No content"
  const normalized = text.replace(/\s+/g, " ").trim()
  return normalized.length > 180 ? `${normalized.slice(0, 180)}...` : normalized
}

export default function SuperadminPage() {
  const searchParams = useSearchParams()
  const tab = searchParams.get("tab") || "overview"

  const overviewRef = useRef<HTMLDivElement | null>(null)
  const announcementsRef = useRef<HTMLDivElement | null>(null)
  const teachersRef = useRef<HTMLDivElement | null>(null)

  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [announcements, setAnnouncements] = useState<Announcement[]>([])

  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")
  const [target, setTarget] = useState("all")

  const [posting, setPosting] = useState(false)
  const [loadingTeachers, setLoadingTeachers] = useState(true)
  const [loadingAnnouncements, setLoadingAnnouncements] = useState(true)

  const fetchTeachers = useCallback(async () => {
    setLoadingTeachers(true)
    try {
      const token = localStorage.getItem("authToken")
      const res = await fetch(`${API_BASE_URL}/api/superadmin/teachers`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) return
      const data = await res.json()
      setTeachers(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error(error)
    } finally {
      setLoadingTeachers(false)
    }
  }, [])

  const fetchAnnouncements = useCallback(async () => {
    setLoadingAnnouncements(true)
    try {
      const res = await fetch(`${API_BASE_URL}/api/announcements/`)
      if (!res.ok) return
      const data = await res.json()
      setAnnouncements(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error(error)
    } finally {
      setLoadingAnnouncements(false)
    }
  }, [])

  useEffect(() => {
    fetchTeachers()
    fetchAnnouncements()
  }, [fetchAnnouncements, fetchTeachers])

  useEffect(() => {
    if (tab === "teachers") {
      teachersRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      return
    }
    if (tab === "announcements") {
      announcementsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      return
    }
    overviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [tab])

  const sortedAnnouncements = useMemo(() => {
    return [...announcements].sort((a, b) => {
      const aTs = parseTimestampMs(a.createdAt) ?? 0
      const bTs = parseTimestampMs(b.createdAt) ?? 0
      return bTs - aTs
    })
  }, [announcements])

  const departmentData = useMemo(() => {
    const counts = new Map<string, number>()

    for (const teacher of teachers) {
      const department = (teacher.department || "").trim().toUpperCase()
      if (!department) continue
      counts.set(department, (counts.get(department) || 0) + 1)
    }

    return Array.from(counts.entries())
      .map(([department, count]) => ({ department, count }))
      .sort((a, b) => b.count - a.count)
  }, [teachers])

  const largestDepartment = useMemo(() => {
    if (!departmentData.length) return "N/A"
    return `${departmentData[0].department} (${departmentData[0].count})`
  }, [departmentData])

  const announcementsToday = useMemo(() => {
    const now = new Date()
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    return sortedAnnouncements.filter((item) => {
      const ts = parseTimestampMs(item.createdAt)
      return ts !== null && ts >= startOfDay
    }).length
  }, [sortedAnnouncements])

  const latestAnnouncementTitle = sortedAnnouncements[0]?.title || "N/A"

  const handleCreate = async () => {
    if (!title.trim() || !content.trim()) {
      alert("Title and content are required")
      return
    }

    setPosting(true)
    try {
      const token = localStorage.getItem("authToken")
      const res = await fetch(`${API_BASE_URL}/api/announcements/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ title, content, target }),
      })

      if (!res.ok) {
        const err = await res.json()
        alert(err.message || "Failed to create announcement")
        return
      }

      alert("Announcement created")
      setTitle("")
      setContent("")
      await fetchAnnouncements()
    } catch (error) {
      console.error(error)
      alert("Server error")
    } finally {
      setPosting(false)
    }
  }

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      <div ref={overviewRef} className="flex items-center justify-between scroll-mt-6">
        <h1 className="text-2xl font-bold">Super Admin Panel</h1>
        <Badge variant="secondary">{teachers.length} Teachers</Badge>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Overview</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Total Teachers</p>
              <Users className="w-4 h-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-semibold">{teachers.length}</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Total Announcements</p>
              <Megaphone className="w-4 h-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-semibold">{sortedAnnouncements.length}</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Departments</p>
              <Building2 className="w-4 h-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-semibold">{departmentData.length}</p>
          </Card>
        </div>
      </section>

      <section ref={teachersRef} className="space-y-4 scroll-mt-6">
        <h2 className="text-lg font-semibold">Teacher Analytics</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-4">
            <p className="text-sm text-muted-foreground mb-1">Total Teachers</p>
            <p className="text-2xl font-semibold">{teachers.length}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-muted-foreground mb-1">Departments</p>
            <p className="text-2xl font-semibold">{departmentData.length}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-muted-foreground mb-1">Largest Department</p>
            <p className="text-xl font-semibold">{largestDepartment}</p>
          </Card>
        </div>

        <Card className="p-4">
          <h3 className="font-semibold mb-3">Department Distribution</h3>
          {loadingTeachers ? (
            <div className="h-72 flex items-center justify-center text-sm text-muted-foreground">
              Loading teacher analytics...
            </div>
          ) : !departmentData.length ? (
            <div className="h-72 flex items-center justify-center text-sm text-muted-foreground">
              No department data available yet.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={departmentData}
                  margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="department" label={{ value: "Department", position: "insideBottom", offset: -4 }} />
                  <YAxis allowDecimals={false} label={{ value: "Teachers", angle: -90, position: "insideLeft" }} />
                  <Tooltip
                    cursor={{ fill: "rgba(148, 163, 184, 0.18)" }}
                    formatter={(value) => [value, "Teachers"]}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {departmentData.map((item, index) => (
                      <Cell
                        key={item.department}
                        fill={CHART_COLORS[index % CHART_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-4">
          <h3 className="font-semibold mb-3">Teacher Management</h3>
          {loadingTeachers ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Loading teachers...</div>
          ) : teachers.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">No teachers found.</div>
          ) : (
            <div className="space-y-2">
              {teachers.map((teacher) => (
                <div key={teacher.uid} className="p-3 border rounded flex items-center justify-between">
                  <div>
                    <div className="font-medium">{teacher.name || teacher.email}</div>
                    <div className="text-xs text-muted-foreground">{teacher.email}</div>
                  </div>
                  <div className="text-sm text-muted-foreground">{teacher.department || "-"}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>

      <section ref={announcementsRef} className="space-y-4 scroll-mt-6">
        <h2 className="text-lg font-semibold">Announcements</h2>

        <Card className="p-4">
          <h3 className="font-semibold mb-3">Create Announcement</h3>

          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="mb-3" />
          <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Content" className="mb-3" />

          <div className="mb-3">
            <label className="text-sm mr-2">Target:</label>
            <select value={target} onChange={(e) => setTarget(e.target.value)} className="px-3 py-2 rounded border h-11 md:h-9 w-full sm:w-auto">
              <option value="all">All users</option>
              <option value="students">Students only</option>
              <option value="teachers">Teachers only</option>
            </select>
          </div>

          <Button onClick={handleCreate} disabled={posting}>
            {posting ? "Posting..." : "Post Announcement"}
          </Button>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-4">
            <p className="text-sm text-muted-foreground mb-1">Total Announcements</p>
            <p className="text-2xl font-semibold">{sortedAnnouncements.length}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-muted-foreground mb-1">Announcements Today</p>
            <p className="text-2xl font-semibold">{announcementsToday}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-muted-foreground mb-1">Latest Title</p>
            <p className="text-sm font-medium truncate">{latestAnnouncementTitle}</p>
          </Card>
        </div>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">Global Announcements</h3>
            <BellRing className="w-4 h-4 text-muted-foreground" />
          </div>

          {loadingAnnouncements ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Loading announcements...</div>
          ) : sortedAnnouncements.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No announcements available.
            </div>
          ) : (
            <div className="space-y-3">
              {sortedAnnouncements.map((item) => (
                <div key={item.id} className="rounded-lg border p-3 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{item.title || "Untitled Announcement"}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</p>
                    </div>
                    <Badge variant="outline">{item.target || "all"}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{getContentPreview(item.content)}</p>
                  <p className="text-xs text-muted-foreground">Author: {item.authorId || "Unknown"}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>
    </div>
  )
}
