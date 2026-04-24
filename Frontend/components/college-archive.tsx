"use client"

import { useState, useEffect, useMemo } from "react"
import { Search, FileText, Download, Eye } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import UserAvatar from "./user-avatar"
import { auth } from "@/lib/firebase"
import { useAuthReady } from "@/lib/useAuthReady"
import { getDisplayName } from "@/lib/utils"
import { API_BASE_URL } from "@/lib/api"

/* -------------------------------
   Types
-------------------------------- */
interface ArchiveNote {
  id: string
  title: string
  description: string
  subject: string
  department: string
  tags: string[]
  uploadedAt: Date
  semester?: number
  size: number | string
  uploaderName?: string
  uploaderAvatar?: string
  verifiedBy?: string
  verifiedAt?: Date
}

/* -------------------------------
   Helpers (MUST be above usage)
-------------------------------- */
function semesterToYear(semester?: number) {
  if (!semester) return "unknown"
  if (semester <= 2) return "FE"
  if (semester <= 4) return "SE"
  if (semester <= 6) return "TE"
  return "BE"
}

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date)

const formatFileSize = (bytes?: number | string) => {
  if (!bytes || isNaN(Number(bytes))) return "—"
  const size = Number(bytes)
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(2)} MB`
}

/* -------------------------------
   Component
-------------------------------- */
export default function CollegeArchive() {
  const ready = useAuthReady()

  const [notes, setNotes] = useState<ArchiveNote[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [searchQuery, setSearchQuery] = useState("")
  const [selectedYear, setSelectedYear] = useState("all")
  const [selectedSubject, setSelectedSubject] = useState("all")
  const [selectedDepartment, setSelectedDepartment] = useState("all")
  const [selectedTag, setSelectedTag] = useState("all")

  /* -------------------------------
     Fetch Verified Notes
  -------------------------------- */
  useEffect(() => {
    if (!ready) return

    const fetchArchive = async () => {
      try {
        const user = auth.currentUser
        if (!user) return

        const token = await user.getIdToken()
        const API = API_BASE_URL

        const res = await fetch(`${API}/api/resources/verified`, {
          headers: { Authorization: token },
        })

        if (!res.ok) {
          setNotes([])
          return
        }

        const data = await res.json()

        const transformed: ArchiveNote[] = data.map((n: any) => ({
          id: n.id,
          title: n.title || "Untitled",
          description: n.description || "",
          subject: n.subject || "General",
          department: n.department || "General",
          tags: Array.isArray(n.tags) ? n.tags : [],
          semester: n.semester,
          uploadedAt: n.createdAt?.seconds
            ? new Date(n.createdAt.seconds * 1000)
            : new Date(),
          size: n.fileSize || n.size || "—",
          uploaderName: n.uploaderName,
          uploaderAvatar: n.uploaderAvatar,
          verifiedBy: n.verifiedBy,
          verifiedAt: n.verifiedAt?.seconds
            ? new Date(n.verifiedAt.seconds * 1000)
            : undefined,
        }))

        setNotes(transformed)
      } catch (err) {
        console.error("Archive fetch failed", err)
        setNotes([])
      } finally {
        setIsLoading(false)
      }
    }

    fetchArchive()
  }, [ready])

  /* -------------------------------
     Filter Options
  -------------------------------- */
  const years = useMemo(
    () => ["all", ...Array.from(new Set(notes.map(n => semesterToYear(n.semester))))],
    [notes]
  )

  const subjects = useMemo(
    () => ["all", ...Array.from(new Set(notes.map(n => n.subject)))],
    [notes]
  )

  const departments = useMemo(
    () => ["all", ...Array.from(new Set(notes.map(n => n.department)))],
    [notes]
  )

  const allTags = useMemo(
    () => ["all", ...Array.from(new Set(notes.flatMap(n => [n.subject, ...n.tags])))],
    [notes]
  )

  /* -------------------------------
     Filtering Logic
  -------------------------------- */
  const filteredNotes = notes.filter(note => {
    const q = searchQuery.toLowerCase()

    const matchesSearch =
      note.title.toLowerCase().includes(q) ||
      note.description.toLowerCase().includes(q) ||
      note.subject.toLowerCase().includes(q)

    const matchesYear =
      selectedYear === "all" ||
      semesterToYear(note.semester) === selectedYear

    const matchesSubject =
      selectedSubject === "all" || note.subject === selectedSubject

    const matchesDepartment =
      selectedDepartment === "all" || note.department === selectedDepartment

    const matchesTag =
      selectedTag === "all" ||
      note.subject === selectedTag ||
      note.tags.includes(selectedTag)

    return (
      matchesSearch &&
      matchesYear &&
      matchesSubject &&
      matchesDepartment &&
      matchesTag
    )
  })

  const API = API_BASE_URL

  /* -------------------------------
     UI
  -------------------------------- */
  return (
    <div className="flex-1 flex flex-col bg-background">
      {/* Header */}
      <div className="h-14 border-b border-border flex items-center px-6 bg-card">
        <h2 className="text-lg font-semibold">College Archive</h2>
        <span className="ml-2 text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">
          Verified Notes
        </span>
      </div>

      {/* Search & Filters */}
      <div className="p-6 border-b border-border bg-card space-y-4">
        <div className="relative max-w-2xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search verified notes..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-10 bg-secondary border-0"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          {[years, subjects, departments, allTags].map((list, i) => (
            <select
              key={i}
              value={[selectedYear, selectedSubject, selectedDepartment, selectedTag][i]}
              onChange={e =>
                [setSelectedYear, setSelectedSubject, setSelectedDepartment, setSelectedTag][i](e.target.value)
              }
              className="px-3 py-2 rounded-lg bg-secondary border-0 text-sm"
            >
              {list.map(v => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          ))}
        </div>
      </div>

      {/* Notes */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredNotes.map(note => {
            const displayName = getDisplayName(note.uploaderName)

            return (
              <Card key={note.id} className="p-4 hover:border-primary/50 transition">
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <FileText className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold">{note.title}</h3>
                    <p className="text-xs font-medium text-primary">{note.subject}</p>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {note.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-3">
                  <UserAvatar name={displayName} avatar={note.uploaderAvatar} />
                  <div className="flex-1">
                    <p className="text-xs font-medium">{displayName}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(note.uploadedAt)} • {formatFileSize(note.size)}
                    </p>
                  </div>
                  <span className="text-xs bg-green-500/10 text-green-500 px-2 py-1 rounded-full">
                    Verified
                  </span>
                </div>

                <div className="flex flex-wrap gap-1 mb-3">
                  <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded">
                    {note.subject}
                  </span>
                  {note.tags.slice(0, 2).map(tag => (
                    <span key={tag} className="text-xs bg-secondary px-2 py-1 rounded">
                      {tag}
                    </span>
                  ))}
                  {note.semester && (
                    <span className="text-xs bg-secondary px-2 py-1 rounded">
                      Semester {note.semester}
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => window.open(`${API}/api/resources/file/${note.id}`, "_blank")}
                  >
                    <Eye className="w-4 h-4 mr-2" />
                    Preview
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => window.open(`${API}/api/resources/file/${note.id}/download`, "_blank")}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download
                  </Button>
                </div>
              </Card>
            )
          })}

          
        </div>
      </div>
    </div>
  )
}
