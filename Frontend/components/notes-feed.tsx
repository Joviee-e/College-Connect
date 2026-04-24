//frontend/components/notes-feed.tsx

"use client"


import { useState, useMemo, useEffect } from "react"
import { API_BASE_URL } from "@/lib/api"
import {
  Download,
  FileText,
  Eye,
  X,
  Search,
  Filter,
  Loader2,
  CheckCircle,
  Upload,
} from "lucide-react"
import UserAvatar from "./user-avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { auth } from "@/lib/firebase"
import { useRouter } from "next/navigation"
import { useAuthReady } from "@/lib/useAuthReady"
import { getDisplayName } from "@/lib/utils"
import UploadResourceModal from "./upload-resource-modal"

/* ------------------ Types ------------------ */
interface Note {
  id: string
  title: string
  description?: string
  subject: string
  type: string
  size: number | string
  uploadedAt: Date
  year?: string
  department?: string
  uploaderName?: string
  uploaderAvatar?: string
  tags: string[]
  status?: string
  verified: boolean
}

/* ------------------ Helpers ------------------ */
const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date)

const formatFileSize = (bytes?: number | string) => {
  if (bytes === undefined || bytes === null) return "—"
  // If already a human readable string, return it as-is
  if (typeof bytes === "string") {
    const trimmed = bytes.trim()
    if (!trimmed) return "—"
    return trimmed
  }

  // Otherwise expect a number (bytes)
  const size = Number(bytes)
  if (isNaN(size)) return "—"
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(2)} MB`
}

/* ------------------ Component ------------------ */
export default function NotesFeed() {
  const router = useRouter()
  const ready = useAuthReady()

  const [notes, setNotes] = useState<Note[]>([])
  const [selectedNote, setSelectedNote] = useState<Note | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [sortBy, setSortBy] = useState("recent")
  const [selectedYear, setSelectedYear] = useState<string>("all")
  const [selectedSubject, setSelectedSubject] = useState<string>("all")
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all")
  const [selectedTag, setSelectedTag] = useState<string>("all")
  const [isLoading, setIsLoading] = useState(true)
  const [showUpload, setShowUpload] = useState(false)

  /* ---------------- Fetch Notes ---------------- */
  const fetchNotes = async () => {
    try {
      const user = auth.currentUser
      if (!user) {
        router.push("/login")
        return
      }

      const token = await user.getIdToken()
      const API = API_BASE_URL

      const res = await fetch(`${API}/api/resources/`, {
        headers: { Authorization: token },
      })

      if (!res.ok) throw new Error("Fetch failed")

      const data = await res.json()

      const mapped: Note[] = data.map((n: any) => {
        const uploadedAt = n.createdAt?.seconds
          ? new Date(n.createdAt.seconds * 1000)
          : new Date()



        return {
          id: n.id,
          title: n.title || "Untitled",
          description: n.description || "",
          subject: n.subject || "General",
          type: (n.fileType || "pdf").toUpperCase(),
          // preserve human-readable size strings or numeric bytes
          size: typeof n.fileSize === "number" ? n.fileSize : (n.fileSize || n.fileSizeBytes || "—"),
          uploadedAt,
          year: uploadedAt.getFullYear().toString(),
          department: n.department || "General",
          uploaderName: n.uploaderName,
          uploaderAvatar: n.uploaderAvatar,
          tags: Array.isArray(n.tags) ? n.tags : [],
          status: n.status || "pending",
          verified: n.status === "verified",
        } as Note
      })

      setNotes(mapped)
    } catch (e) {
      console.error(e)
      setNotes([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (!ready) return
    fetchNotes()
  }, [ready])

  useEffect(() => {
    const onProfileUpdated = () => {
      void fetchNotes()
    }
    window.addEventListener("user-profile-updated", onProfileUpdated as EventListener)
    return () => {
      window.removeEventListener("user-profile-updated", onProfileUpdated as EventListener)
    }
  }, [])

  /* ---------------- Filters ---------------- */
  // Lists for filters
  const years = useMemo(() => {
    const s = new Set<string>()
    notes.forEach(n => s.add(n.year || new Date(n.uploadedAt).getFullYear().toString()))
    return ["all", ...Array.from(s).sort()]
  }, [notes])

  const subjects = useMemo(() => ["all", ...Array.from(new Set(notes.map(n => n.subject))).sort()], [notes])

  const departments = useMemo(() => ["all", ...Array.from(new Set(notes.map(n => n.department || "General"))).sort()], [notes])

  const tags = useMemo(() => ["all", ...Array.from(new Set(notes.flatMap(n => n.tags)))], [notes])

  const filteredNotes = useMemo(() => {
    let result = [...notes]

    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      result = result.filter(n =>
        n.title.toLowerCase().includes(q) ||
        n.description?.toLowerCase().includes(q) ||
        n.subject.toLowerCase().includes(q)
      )
    }

    if (selectedYear && selectedYear !== "all") {
      result = result.filter(n => (n.year || new Date(n.uploadedAt).getFullYear().toString()) === selectedYear)
    }

    if (selectedSubject && selectedSubject !== "all") {
      result = result.filter(n => n.subject === selectedSubject)
    }

    if (selectedDepartment && selectedDepartment !== "all") {
      result = result.filter(n => (n.department || "General") === selectedDepartment)
    }

    if (selectedTag && selectedTag !== "all") {
      result = result.filter(n => n.tags.includes(selectedTag))
    }

    if (sortBy === "recent") {
      result.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime())
    }

    return result
  }, [notes, searchQuery, selectedYear, selectedSubject, selectedDepartment, selectedTag, sortBy])

  /* ---------------- UI ---------------- */
  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="p-6 border-b bg-card space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Notes Feed</h2>

          {/* Upload Button */}
          <Button onClick={() => setShowUpload(true)}>
            <Upload className="w-4 h-4 mr-2" />
            Upload Notes
          </Button>
        </div>

        <div className="flex flex-wrap gap-4 items-center">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search notes..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-[160px]">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Most Recent</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap gap-3">
          <select
            value={selectedYear}
            onChange={e => setSelectedYear(e.target.value)}
            className="px-3 py-2 rounded-lg bg-secondary border-0 text-sm text-foreground"
          >
            <option value="all">All Years</option>
            {years.filter(y => y !== "all").map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>

          <select
            value={selectedSubject}
            onChange={e => setSelectedSubject(e.target.value)}
            className="px-3 py-2 rounded-lg bg-secondary border-0 text-sm text-foreground"
          >
            <option value="all">All Subjects</option>
            {subjects.filter(s => s !== "all").map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={selectedDepartment}
            onChange={e => setSelectedDepartment(e.target.value)}
            className="px-3 py-2 rounded-lg bg-secondary border-0 text-sm text-foreground"
          >
            <option value="all">All Departments</option>
            {departments.filter(d => d !== "all").map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={selectedTag}
            onChange={e => setSelectedTag(e.target.value)}
            className="px-3 py-2 rounded-lg bg-secondary border-0 text-sm text-foreground"
          >
            <option value="all">All Tags</option>
            {tags.filter(t => t !== "all").map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {isLoading ? (
          <div className="flex justify-center items-center h-full">
            <Loader2 className="animate-spin w-8 h-8" />
          </div>
        ) : (
          <div className="flex flex-col gap-6 w-full pr-4">
            {filteredNotes.map(note => {
              const displayName = getDisplayName(note.uploaderName)

              return (
                <div
                  key={note.id}
                  onClick={() => setSelectedNote(note)}
                  className="relative bg-card border rounded-xl p-5 h-[260px] flex flex-col justify-between cursor-pointer hover:shadow-md transition"
                >
                  {note.status === "verified" && (
  <div className="absolute top-3 right-3 flex items-center gap-1 text-green-600 text-xs font-medium">
    <CheckCircle className="w-4 h-4" />
    Verified
  </div>
)}

{note.status === "rejected" && (
  <div className="absolute top-3 right-3 flex items-center gap-1 text-red-600 text-xs font-medium">
    <X className="w-4 h-4" />
    Rejected
  </div>
)}

{(!note.status || note.status === "pending") && (
  <div className="absolute top-3 right-3 flex items-center gap-1 text-yellow-600 text-xs font-medium">
    <svg
      className="w-4 h-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M12 8v4" />
      <circle cx="12" cy="16" r="1" />
    </svg>
    Pending
  </div>
)}


                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      <UserAvatar name={displayName} avatar={note.uploaderAvatar} size="sm" />
                      <div>
                        <div className="font-medium">{displayName}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatDate(note.uploadedAt)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="w-5 h-5 text-primary" />
                      <h3 className="font-semibold line-clamp-1">{note.title}</h3>
                    </div>

                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {note.description}
                    </p>
                  </div>

                  <div className="flex items-end justify-between">
                    <div>
                      <div className="text-xs text-muted-foreground mb-2">
                        {note.type} • {formatFileSize(note.size)}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <span className="px-2 py-1 rounded bg-primary/10 text-primary text-xs">
                          {note.subject}
                        </span>
                        {note.tags.slice(0, 2).map(tag => (
                          <span
                            key={tag}
                            className="px-2 py-1 rounded bg-secondary text-xs"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          const API = API_BASE_URL
                          window.open(`${API}/api/resources/file/${note.id}`, "_blank")
                        }}
                      >
                        <Eye className="w-4 h-4 mr-2" />
                        Preview
                      </Button>

                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          const API = API_BASE_URL
                          window.open(`${API}/api/resources/file/${note.id}/download`, "_blank")
                        }}
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {selectedNote && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedNote(null)}
        >
          <div
            className="bg-card rounded-2xl max-w-xl w-full p-6"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-3">
                <h3 className="text-xl font-bold">{selectedNote.title}</h3>
                {selectedNote.status === "verified" ? (
                  <div className="flex items-center gap-1 text-green-600 text-xs font-medium">
                    <CheckCircle className="w-4 h-4" />
                    Verified
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-yellow-600 text-xs font-medium">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 8v4" /><circle cx="12" cy="16" r="1" /></svg>
                    Pending
                  </div>
                )}
              </div>

              <Button variant="ghost" onClick={() => setSelectedNote(null)}>
                <X />
              </Button>
            </div>

            <p className="text-muted-foreground mb-6">
              {selectedNote.description}
            </p>

            <div className="flex gap-3">
              <Button
                variant="secondary"
                onClick={() =>
                  window.open(
                    `${API_BASE_URL}/api/resources/file/${selectedNote.id}/download`,
                    "_blank"
                  )
                }
              >
                <Download className="w-4 h-4 mr-2" />
                Download
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      <UploadResourceModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        subjects={subjects}
        onUploaded={() => {
          fetchNotes()
          setShowUpload(false)
        }}
      />
    </div>
  )
}
