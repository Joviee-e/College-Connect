"use client"
import { API_BASE_URL } from "@/lib/api"
//frontend/components/admin-dashboard.tsx



import { useState, useEffect } from "react"
import { FileText, Upload, Search, Loader2, Menu, Megaphone, BookOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import AdminProfileMenu from "./admin-profile-menu"
import UploadResourceModal from "@/components/upload-resource-modal"
import CreateAnnouncementDialog from "@/components/create-announcement-dialog"
import ClassTeacherSetupModal from "@/components/class-teacher-setup-modal"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { auth } from "@/lib/firebase"
import { useAuthReady } from "@/lib/useAuthReady"
import { getDisplayName } from "@/lib/utils"


type AdminTab = "pending" | "verified"

interface AdminDashboardProps {
  onSwitchToUserMode: () => void
  onLogout: () => void
}

interface Note {
  id: string
  title: string
   subject?: string 
  createdAt?: { seconds?: number } | Date
  uploadedAt?: Date | { seconds: number }
  uploaderName?: string
}

export default function AdminDashboard({
  onSwitchToUserMode,
  onLogout,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("pending")
  const [searchQuery, setSearchQuery] = useState("")
  const [pendingData, setPendingData] = useState<Note[]>([])
  const [verifiedData, setVerifiedData] = useState<Note[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [adminName, setAdminName] = useState("Admin")
  const [subjects, setSubjects] = useState<string[]>([])
  const [showUpload, setShowUpload] = useState(false)
  const [announcementOpen, setAnnouncementOpen] = useState(false)
  const [classTeacherOpen, setClassTeacherOpen] = useState(false)
  const [syllabusOpen, setSyllabusOpen] = useState(false)
  const [isClassTeacher, setIsClassTeacher] = useState(false)
  const [classTeacherLoaded, setClassTeacherLoaded] = useState(false)
  const [classTeacherProfile, setClassTeacherProfile] = useState<any>(null)
  const [selectedSubject, setSelectedSubject] = useState<string>("all")
  const [selectedProgressSubject, setSelectedProgressSubject] = useState<string>("")
  const [progressDepartment, setProgressDepartment] = useState<string>("")
  const [progressYear, setProgressYear] = useState<string>("")
  const [progressDivision, setProgressDivision] = useState<string>("")
  const [progressSemester, setProgressSemester] = useState<string>("")
  const [completedChapters, setCompletedChapters] = useState<number>(0)
  const [totalChapters, setTotalChapters] = useState<number>(0)
  const [progressMessage, setProgressMessage] = useState<string>("")
  const [progressError, setProgressError] = useState<string>("")
  const [progressSuccess, setProgressSuccess] = useState(false)
  const [progressSubmitting, setProgressSubmitting] = useState(false)
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest")
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  /* ----------------------------------
     Load user info + subjects
  -----------------------------------*/
  useEffect(() => {
    const userStr = localStorage.getItem("user")
    if (!userStr) return

    try {
      const user = JSON.parse(userStr)
      setAdminName(user.name || "Admin")
      setSubjects(user.subjects || [])
    } catch (e) {
      console.error("Failed to parse user", e)
    }
  }, [])

  /* ----------------------------------
     Fetch admin data
  -----------------------------------*/
  const ready = useAuthReady()

  // central fetch function so we can refresh lists after actions
  const fetchData = async () => {
    setIsLoading(true)
    try {
      const user = auth.currentUser
      if (!user) return

      const token = await user.getIdToken()
      const API = API_BASE_URL

      const [pendingRes, verifiedRes] = await Promise.all([
        fetch(`${API}/api/admin/pending`, {
          headers: { Authorization: token },
        }),
        fetch(`${API}/api/admin/verified`, {
          headers: { Authorization: token },
        }),
      ])

      if (pendingRes.ok) {
        setPendingData(await pendingRes.json())
      } else {
        setPendingData([])
      }

      if (verifiedRes.ok) {
        setVerifiedData(await verifiedRes.json())
      } else {
        setVerifiedData([])
      }
    } catch (err) {
      console.error("Admin fetch failed", err)
      setPendingData([])
      setVerifiedData([])
    } finally {
      setIsLoading(false)
    }
  }

  async function fetchClassTeacherProfile() {
    try {
      const user = auth.currentUser
      if (!user) return
      const token = await user.getIdToken()
      const API = API_BASE_URL
      const res = await fetch(`${API}/api/teacher/class-teacher/profile`, {
        headers: { Authorization: token },
      })

      if (res.ok) {
        const data = await res.json()
        setIsClassTeacher(true)
        setClassTeacherProfile(data)
      } else {
        setIsClassTeacher(false)
        setClassTeacherProfile(null)
      }
    } catch (err) {
      console.error("Failed to load class teacher profile", err)
      setIsClassTeacher(false)
      setClassTeacherProfile(null)
    } finally {
      setClassTeacherLoaded(true)
    }
  }

  useEffect(() => {
    if (!ready) return
    fetchData()
    fetchClassTeacherProfile()
  }, [ready])

  useEffect(() => {
    if (!selectedProgressSubject && subjects.length > 0) {
      setSelectedProgressSubject(subjects[0])
    }
  }, [subjects, selectedProgressSubject])

  useEffect(() => {
    const profile = classTeacherProfile || {}
    if (profile.department) setProgressDepartment(profile.department)
    if (profile.year) setProgressYear(profile.year)
    if (profile.division) setProgressDivision(profile.division)
    if (profile.semester) setProgressSemester(String(profile.semester))

    if (!profile.department || !profile.year || !profile.division || !profile.semester) {
      const raw = localStorage.getItem("user")
      if (!raw) return
      try {
        const parsed = JSON.parse(raw)
        if (!profile.department && parsed?.department) setProgressDepartment(parsed.department)
        if (!profile.year && parsed?.year) setProgressYear(parsed.year)
        if (!profile.division && parsed?.division) setProgressDivision(parsed.division)
        if (!profile.semester && parsed?.semester) setProgressSemester(String(parsed.semester))
      } catch {
        // no-op
      }
    }
  }, [classTeacherProfile])

  useEffect(() => {
    const fetchSubjectSyllabus = async () => {
      if (!selectedProgressSubject || subjects.length === 0) {
        return
      }
      if (!progressDepartment || !progressYear || !progressDivision || !progressSemester) {
        return
      }

      try {
        const user = auth.currentUser
        if (!user) return

        const token = await user.getIdToken()
        const params = new URLSearchParams({
          subject: selectedProgressSubject,
          department: progressDepartment,
          year: progressYear,
          division: progressDivision,
          semester: progressSemester,
        })
        const res = await fetch(
          `${API_BASE_URL}/api/teacher/syllabus?${params.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        if (!res.ok) {
          return
        }

        const data = await res.json()
        const entry = Array.isArray(data.syllabi) ? data.syllabi[0] : null
        if (entry) {
          setCompletedChapters(entry.completedModules ?? entry.completedTopics ?? 0)
          setTotalChapters(entry.totalModules ?? entry.totalTopics ?? 0)
        }
      } catch (err) {
        console.error("Failed to load syllabus record:", err)
      }
    }

    fetchSubjectSyllabus()
  }, [
    selectedProgressSubject,
    subjects,
    progressDepartment,
    progressYear,
    progressDivision,
    progressSemester,
  ])

  const handleUpdateProgress = async () => {
    setProgressError("")
    setProgressSuccess(false)
    setProgressMessage("")

    if (subjects.length === 0) {
      setProgressError("Add your assigned subjects to your profile before updating syllabus")
      return
    }

    if (!selectedProgressSubject || !subjects.includes(selectedProgressSubject)) {
      setProgressError("You can only update your assigned subjects")
      return
    }
    if (!progressDepartment || !progressYear || !progressDivision || !progressSemester) {
      setProgressError("Please select department, year, division, and semester")
      return
    }

    if (totalChapters <= 0) {
      setProgressError("Total chapters must be greater than 0")
      return
    }

    if (completedChapters < 0 || completedChapters > totalChapters) {
      setProgressError("Completed chapters must be within the valid range")
      return
    }

    try {
      const user = auth.currentUser
      if (!user) {
        setProgressError("You must be signed in to update progress")
        return
      }

      setProgressSubmitting(true)
      const token = await user.getIdToken()
      const API = API_BASE_URL
      const res = await fetch(`${API}/api/teacher/syllabus/update`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          department: progressDepartment,
          year: progressYear,
          division: progressDivision,
          semester: progressSemester,
          subject: selectedProgressSubject,
          completedModules: completedChapters,
          totalModules: totalChapters,
          // Backward-compatible aliases
          completedTopics: completedChapters,
          totalTopics: totalChapters,
        }),
      })

      if (!res.ok) {
        const text = await res.text()
        let data: any = {}
        try {
          data = JSON.parse(text)
        } catch {
          data = { error: text || "Unable to update progress" }
        }
        throw new Error(data.error || "Unable to update progress")
      }

      setProgressSuccess(true)
      setProgressMessage("Chapter progress updated successfully")
      window.dispatchEvent(new CustomEvent("syllabus-updated"))
    } catch (err) {
      setProgressError(err instanceof Error ? err.message : "Update failed")
    } finally {
      setProgressSubmitting(false)
    }
  }

  const subjectOptions = subjects
  const DEPARTMENTS = ["COMP", "IT", "MECH", "ELEC", "ENTC", "CIVIL"]
  const YEARS = ["FE", "SE", "TE", "BE"]
  const DIVISIONS = ["A", "B", "C"]
  const SEMESTERS = ["1", "2", "3", "4", "5", "6", "7", "8"]

  const progressPercent =
    totalChapters > 0 ? Math.min(100, Math.round((completedChapters / totalChapters) * 100)) : 0

  const handleApprove = async (id: string) => {
    try {
      const user = auth.currentUser
      if (!user) return
      const token = await user.getIdToken()
      const API = API_BASE_URL
      const res = await fetch(`${API}/api/admin/verify/${id}`, {
        method: "POST",
        headers: { Authorization: token },
      })
      if (res.ok) {
        await fetchData()
      }
    } catch (err) {
      console.error("Approve failed", err)
    }
  }

  const handleReject = async (id: string) => {
    try {
      const user = auth.currentUser
      if (!user) return
      const token = await user.getIdToken()
      const API = API_BASE_URL
      const res = await fetch(`${API}/api/admin/reject/${id}`, {
        method: "POST",
        headers: { Authorization: token },
      })
      if (res.ok) {
        await fetchData()
      }
    } catch (err) {
      console.error("Reject failed", err)
    }
  }
  const applyFilters = (data: Note[]) => {
  let result = [...data]

  // 🔍 Search
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase()
    result = result.filter(
      (n) =>
        n.title?.toLowerCase().includes(q) ||
        n.uploaderName?.toLowerCase().includes(q)
    )
  }

  // 🏷 Subject filter
  if (selectedSubject !== "all") {
    result = result.filter((n) => n.subject === selectedSubject)
  }

  // 🕒 Sort
  result.sort((a, b) =>
    sortOrder === "newest"
      ? getTime(b.createdAt) - getTime(a.createdAt)
      : getTime(a.createdAt) - getTime(b.createdAt)
  )

  return result
}

 

  // Helper: safely convert a Firestore-like createdAt ({ seconds }) or Date into a JS Date
  const formatCreatedAt = (createdAt?: Date | { seconds?: number }) => {
    if (!createdAt) return new Date()
    if (createdAt instanceof Date) return createdAt
    if (typeof createdAt === "object" && typeof createdAt.seconds === "number") {
      return new Date(createdAt.seconds * 1000)
    }
    return new Date()
  }
  const getTime = (date?: Date | { seconds?: number }) => {
  if (!date) return 0
  if (date instanceof Date) return date.getTime()
  if (typeof date === "object" && date.seconds) {
    return date.seconds * 1000
  }
  return 0
}

  const renderSidebar = (onItemSelect?: () => void) => (
    <>
      <div className="p-4 border-b border-border">
        <h1 className="text-xl font-bold">Welcome back</h1>
        <p className="text-xs text-muted-foreground">{adminName}</p>
      </div>

      <div className="px-2 py-4 space-y-1">
        <button
          onClick={() => {
            setActiveTab("pending")
            onItemSelect?.()
          }}
          className={`w-full flex justify-between px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
            activeTab === "pending"
              ? "bg-secondary text-foreground ring-1 ring-border shadow-sm"
              : "text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
          }`}
        >
          Pending Verification
          <span>{pendingData.length}</span>
        </button>

        <button
          onClick={() => {
            setActiveTab("verified")
            onItemSelect?.()
          }}
          className={`w-full flex justify-between px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
            activeTab === "verified"
              ? "bg-secondary text-foreground ring-1 ring-border shadow-sm"
              : "text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
          }`}
        >
          Verified Notes
          <span>{verifiedData.length}</span>
        </button>

        <Button
          className="w-full mt-2 justify-start"
          variant="secondary"
          onClick={() => {
            setShowUpload(true)
            onItemSelect?.()
          }}
        >
          <Upload className="w-4 h-4 mr-2" />
          Upload Verified Note
        </Button>

        <div className="mt-4 space-y-2 border-t border-border pt-4">
          <Button
            className="w-full justify-start"
            variant="outline"
            onClick={() => {
              setClassTeacherOpen(true)
              onItemSelect?.()
            }}
          >
            <BookOpen className="w-4 h-4 mr-2" />
            Class Teacher Setup
          </Button>

          <Button
            className="w-full justify-start"
            variant="outline"
            onClick={() => {
              setAnnouncementOpen(true)
              onItemSelect?.()
            }}
            disabled={!isClassTeacher}
          >
            <Megaphone className="w-4 h-4 mr-2" />
            Post Announcement
          </Button>

          <Button
            className="w-full justify-start"
            variant="outline"
            onClick={() => {
              setSyllabusOpen(true)
              onItemSelect?.()
            }}
            disabled={subjects.length === 0}
          >
            <BookOpen className="w-4 h-4 mr-2" />
            Update Syllabus
          </Button>
        </div>
      </div>

      <div className="flex-1" />

      <div className="p-3 border-t border-border">
        <AdminProfileMenu
          onSwitchToUserMode={onSwitchToUserMode}
          onLogout={onLogout}
        />
      </div>
    </>
  )


  /* ----------------------------------
     UI
  -----------------------------------*/
  return (
    <div className="flex h-dvh bg-background overflow-hidden">
      <header className="md:hidden fixed top-0 inset-x-0 h-14 border-b border-border bg-background/95 backdrop-blur-sm z-30 flex items-center px-3">
        <Button variant="ghost" size="icon" onClick={() => setMobileNavOpen(true)} aria-label="Open admin menu">
          <Menu className="w-5 h-5" />
        </Button>
        <p className="ml-2 font-semibold">Admin Dashboard</p>
      </header>

      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="p-0 w-[85vw] max-w-[20rem]">
          <div className="h-full bg-card border-r border-border flex flex-col">
            {renderSidebar(() => setMobileNavOpen(false))}
          </div>
        </SheetContent>
      </Sheet>

      {/* LEFT SIDEBAR */}
      <div className="hidden md:flex w-64 bg-card border-r border-border flex-col">
        {renderSidebar()}
      </div>

      {/* MAIN CONTENT */}
      <div className="flex-1 min-w-0 flex flex-col pt-14 md:pt-0">
        {/* Filters */}
        <div className="p-4 md:p-6 border-b border-border bg-card">
  <div className="flex flex-wrap gap-3 md:gap-4 items-center">
    {/* Search */}
    <div className="relative w-full sm:w-64">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
      <Input
        placeholder="Search notes..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="pl-10 bg-secondary border-0"
      />
    </div>

    {/* Subject Filter */}
    <select
      className="bg-secondary px-3 py-2 rounded-md text-sm h-11 md:h-9 w-full sm:w-auto"
      value={selectedSubject}
      onChange={(e) => setSelectedSubject(e.target.value)}
    >
      <option value="all">All Subjects</option>
      {Array.from(
        new Set([...pendingData, ...verifiedData].map(n => n.subject).filter(Boolean))
      ).map((sub) => (
        <option key={sub} value={sub!}>
          {sub}
        </option>
      ))}
    </select>

    {/* Sort */}
    <select
      className="bg-secondary px-3 py-2 rounded-md text-sm h-11 md:h-9 w-full sm:w-auto"
      value={sortOrder}
      onChange={(e) => setSortOrder(e.target.value as any)}
    >
      <option value="newest">Newest First</option>
      <option value="oldest">Oldest First</option>
    </select>
  </div>
</div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
          ) : (
            <>
              {activeTab === "pending" ? (
                pendingData.length === 0 ? (
                  <div className="text-center py-12">
                    <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-muted-foreground">No pending notes to review</p>
                  </div>
                ) : (
                  <div className="space-y-4">
  {applyFilters(pendingData).map((note) => {
    const displayName = getDisplayName(note.uploaderName)
    const API = API_BASE_URL

    return (
      <div
        key={note.id}
        className="bg-card border border-border rounded-2xl p-5 shadow-sm hover:shadow-md transition-all"
      >
        {/* Top Row */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex gap-4">
            {/* File Icon */}
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <FileText className="w-6 h-6 text-primary" />
            </div>

            {/* Content */}
            <div>
              <h3 className="font-semibold text-base leading-tight">
                {note.title}
              </h3>
              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                {note.subject || "Pending review"}
              </p>
            </div>
          </div>

          {/* Status */}
          <span className="text-xs px-3 py-1 rounded-full bg-yellow-100 text-yellow-700 font-medium">
            Pending
          </span>
        </div>

        {/* Meta */}
        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">
              {displayName?.[0] || "U"}
            </div>

            <div className="text-xs text-muted-foreground">
              <div className="font-medium text-foreground">
                {displayName}
              </div>
              <div>
                {new Intl.DateTimeFormat("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                }).format(formatCreatedAt(note.createdAt))}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                window.open(`${API}/api/resources/file/${note.id}`, "_blank")
              }
            >
              Preview
            </Button>

            <Button
              size="sm"
              className="bg-green-600 hover:bg-green-700 text-white"
              onClick={() => handleApprove(note.id)}
            >
              Verify
            </Button>



            <Button
              size="sm"
              variant="ghost"
              className="hover:bg-red-600 hover:text-white border border-black-600"
              onClick={() => handleReject(note.id)}
            >
              Reject
            </Button>
          </div>
        </div>

        {/* Tags */}
        {note.subject && (
          <div className="flex flex-wrap gap-2 mt-4">
            <span className="text-xs px-3 py-1 rounded-md bg-secondary text-muted-foreground">
              {note.subject}
            </span>
          </div>
        )}
      </div>
    )
  })}
</div>

                )
              ) : (
                verifiedData.length === 0 ? (
                  <div className="text-center py-12">
                    <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-muted-foreground">No verified notes found</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
  {applyFilters(verifiedData).map((note) => {
    const displayName = getDisplayName(note.uploaderName)

    return (
      <div
        key={note.id}
        className="bg-card border border-border rounded-2xl p-5 shadow-sm hover:shadow-md transition-all"
      >
        {/* Top */}
        <div className="flex gap-4">
          {/* File Icon */}
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <FileText className="w-6 h-6 text-primary" />
          </div>

          {/* Title + Desc */}
          <div className="flex-1">
            <h3 className="font-semibold text-base leading-tight">
              {note.title}
            </h3>
            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
              {note.subject || "Study material"}
            </p>
          </div>
        </div>

        {/* Meta */}
        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-3">
            {/* Avatar */}
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">
              {displayName[0] || "U"}
            </div>

            <div className="text-xs text-muted-foreground">
              <div className="font-medium text-foreground">
                {displayName}
              </div>
              <div>
                {new Intl.DateTimeFormat("en-US", {
                  month: "numeric",
                  day: "numeric",
                  year: "numeric",
                }).format(formatCreatedAt(note.createdAt))}
              </div>
            </div>
          </div>

          {/* Verified pill */}
          <span className="text-xs px-3 py-1 rounded-full bg-green-100 text-green-700 font-medium">
            Verified
          </span>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-2 mt-4">
          {(note.subject ? [note.subject] : []).map((tag) => (
            <span
              key={tag}
              className="text-xs px-3 py-1 rounded-md bg-secondary text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </div>

      {/* Actions */}
<div className="flex gap-3 mt-5">
  {/* Preview */}
  <button
    onClick={() => {
      const API = API_BASE_URL
      window.open(`${API}/api/resources/file/${note.id}`, "_blank")
    }}
    className="
      flex items-center gap-2
      px-4 py-2
      rounded-full
      bg-primary/10 text-primary
      hover:bg-primary hover:text-white
      transition-all
      text-sm font-medium
    "
  >
    Preview
  </button>

  {/* Download */}
  <button
    onClick={() => {
      const API = API_BASE_URL
      window.open(`${API}/api/resources/file/${note.id}/download`, "_blank")
    }}
    className="
      flex items-center gap-2
      px-4 py-2
      rounded-full
      bg-secondary text-foreground
      hover:bg-foreground hover:text-background
      transition-all
      text-sm font-medium
    "
  >
    Download
  </button>
</div>

      </div>
    )
  })}
</div>

                )
              )}
            </>
          )}
        </div>
      </div>

      <CreateAnnouncementDialog
        isOpen={announcementOpen}
        onClose={() => setAnnouncementOpen(false)}
        onSuccess={() => {
          setAnnouncementOpen(false)
        }}
      />

      <ClassTeacherSetupModal
        isOpen={classTeacherOpen}
        onClose={() => setClassTeacherOpen(false)}
        onSuccess={() => {
          setClassTeacherOpen(false)
          fetchClassTeacherProfile()
        }}
      />

      <Dialog open={syllabusOpen} onOpenChange={setSyllabusOpen}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>Update chapter coverage</DialogTitle>
            <DialogDescription>
              Update syllabus progress for your assigned subjects.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="progress-department">Department</Label>
                <select
                  id="progress-department"
                  className="mt-2 w-full rounded-xl border border-border bg-secondary px-3 py-2 text-sm"
                  value={progressDepartment}
                  onChange={(e) => setProgressDepartment(e.target.value)}
                >
                  <option value="">Select department</option>
                  {DEPARTMENTS.map((dep) => (
                    <option key={dep} value={dep}>
                      {dep}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="progress-year">Year</Label>
                <select
                  id="progress-year"
                  className="mt-2 w-full rounded-xl border border-border bg-secondary px-3 py-2 text-sm"
                  value={progressYear}
                  onChange={(e) => setProgressYear(e.target.value)}
                >
                  <option value="">Select year</option>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="progress-division">Division</Label>
                <select
                  id="progress-division"
                  className="mt-2 w-full rounded-xl border border-border bg-secondary px-3 py-2 text-sm"
                  value={progressDivision}
                  onChange={(e) => setProgressDivision(e.target.value)}
                >
                  <option value="">Select division</option>
                  {DIVISIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="progress-semester">Semester</Label>
                <select
                  id="progress-semester"
                  className="mt-2 w-full rounded-xl border border-border bg-secondary px-3 py-2 text-sm"
                  value={progressSemester}
                  onChange={(e) => setProgressSemester(e.target.value)}
                >
                  <option value="">Select semester</option>
                  {SEMESTERS.map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <Label htmlFor="progress-subject">Subject</Label>
              <select
                id="progress-subject"
                className="mt-2 w-full rounded-xl border border-border bg-secondary px-3 py-2 text-sm"
                value={selectedProgressSubject}
                onChange={(e) => setSelectedProgressSubject(e.target.value)}
              >
                <option value="">Choose subject</option>
                {subjectOptions.length > 0 ? (
                  subjectOptions.map((subject) => (
                    <option key={subject} value={subject}>
                      {subject}
                    </option>
                  ))
                ) : (
                  <option value="" disabled>
                    Add assigned subjects in your profile
                  </option>
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="completed-chapters">Completed</Label>
                <Input
                  id="completed-chapters"
                  type="number"
                  min={0}
                  value={completedChapters}
                  onChange={(e) => setCompletedChapters(Number(e.target.value))}
                  placeholder="0"
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="total-chapters">Total</Label>
                <Input
                  id="total-chapters"
                  type="number"
                  min={1}
                  value={totalChapters}
                  onChange={(e) => setTotalChapters(Number(e.target.value))}
                  placeholder="0"
                  className="mt-2"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>Progress</span>
                <span>{progressPercent}%</span>
              </div>
              <div className="h-2 rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {progressError && (
              <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {progressError}
              </div>
            )}
            {progressSuccess && (
              <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {progressMessage || "Progress updated successfully"}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSyllabusOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateProgress} disabled={progressSubmitting}>
              {progressSubmitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Save progress
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* UPLOAD MODAL */}
      <UploadResourceModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        subjects={subjects}
        onUploaded={() => {
          fetchData()
          setShowUpload(false)
        }}
      />
    </div>
  )
}
