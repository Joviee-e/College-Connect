"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, Upload } from "lucide-react"
import UserAvatar from "@/components/user-avatar"
import { auth } from "@/lib/firebase"
import { useAuthReady } from "@/lib/useAuthReady"

import { API_BASE_URL } from "@/lib/api"
const API = API_BASE_URL

const BRANCH_MAP: Record<string, string> = {
  comp: "Computer Engineering",
  it: "Information Technology",
  ext: "Electronics & Telecommunication",
  mech: "Mechanical",
  civil: "Civil Engineering",
  ece: "Electronics & Communication",
}

const SECTION_OPTIONS = ["A", "B", "C", "D", "E", "F"]
const DEPARTMENT_OPTIONS = Array.from(new Set(Object.values(BRANCH_MAP))).sort((a, b) => a.localeCompare(b))

type SetupForm = {
  rollNumber: string
  department: string
  yearOfStudy: number
  currentSemester: number
  section: string
  avatar: string
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function deriveFromEmail(email: string) {
  const normalized = email.trim().toLowerCase()
  const localPart = normalized.split("@")[0] || ""
  const subdomain = normalized.match(/@([a-z]+)\.fcrit\.ac\.in$/i)?.[1]?.toLowerCase() || ""

  const rollNumber = (localPart.match(/\d+/g) || []).join("")

  let admissionYear = new Date().getFullYear()
  if (rollNumber.length >= 4) {
    const firstFour = rollNumber.slice(0, 4)
    const firstNum = Number(firstFour)
    if (firstNum >= 2000 && firstNum <= 2099) {
      admissionYear = firstNum
    } else if (/^\d{4}$/.test(firstFour)) {
      admissionYear = 2000 + Number(firstFour.slice(2))
    }
  }

  const now = new Date()
  const month = now.getMonth() + 1
  const calendarYear = now.getFullYear()
  const academicStartYear = month >= 6 ? calendarYear : calendarYear - 1
  const isOddHalf = month >= 6 && month <= 11

  const yearOfStudy = clamp(academicStartYear - admissionYear + 1, 1, 4)
  const semester = clamp((yearOfStudy - 1) * 2 + (isOddHalf ? 1 : 2), 1, 8)

  return {
    rollNumber,
    admissionYear,
    department: BRANCH_MAP[subdomain] || "",
    yearOfStudy,
    currentSemester: semester,
  }
}

export default function StudentSetupPage() {
  const router = useRouter()
  const ready = useAuthReady()

  const [isChecking, setIsChecking] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [form, setForm] = useState<SetupForm>({
    rollNumber: "",
    department: "",
    yearOfStudy: 1,
    currentSemester: 1,
    section: "",
    avatar: "",
  })

  const derived = useMemo(() => deriveFromEmail(email), [email])

  useEffect(() => {
    if (!ready) return

    const init = async () => {
      try {
        const user = auth.currentUser
        if (!user) {
          router.replace("/login")
          return
        }

        const token = await user.getIdToken()
        const res = await fetch(`${API}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (!res.ok) {
          router.replace("/login")
          return
        }

        const data = await res.json()

        if (data.role === "teacher" || data.role === "admin") {
          const adminMode = localStorage.getItem("adminMode") === "true"
          if (data.profileComplete) router.replace(adminMode || data.role === "admin" ? "/admin" : "/notes")
          else router.replace("/teacher/setup")
          return
        }

        if (data.role !== "student") {
          router.replace("/notes")
          return
        }

        if (data.profileComplete) {
          router.replace("/notes")
          return
        }

        const userEmail = data.email || user.email || ""
        const guessed = deriveFromEmail(userEmail)
        setName(data.name || "Student")
        setEmail(userEmail)
        setForm({
          rollNumber: data.rollNumber || guessed.rollNumber,
          department: data.department || data.branch || guessed.department,
          yearOfStudy: Number(data.yearOfStudy || guessed.yearOfStudy),
          currentSemester: Number(data.currentSemester || guessed.currentSemester),
          section: data.section || "",
          avatar: data.avatar || "",
        })
      } catch (error) {
        console.error(error)
        router.replace("/login")
      } finally {
        setIsChecking(false)
      }
    }

    init()
  }, [ready, router])

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 500 * 1024) {
      alert("Profile photo must be less than 500KB")
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      setForm((prev) => ({ ...prev, avatar: reader.result as string }))
    }
    reader.readAsDataURL(file)
  }

  const handleYearChange = (year: number) => {
    const isOddSemester = form.currentSemester % 2 === 1
    const adjustedSemester = clamp((year - 1) * 2 + (isOddSemester ? 1 : 2), 1, 8)
    setForm((prev) => ({ ...prev, yearOfStudy: year, currentSemester: adjustedSemester }))
  }

  const handleSubmit = async () => {
    if (!form.rollNumber || !form.department || !form.section) {
      alert("Please fill all required fields")
      return
    }

    try {
      setIsSubmitting(true)
      const user = auth.currentUser
      if (!user) return

      const token = await user.getIdToken()
      const payload = {
        rollNumber: form.rollNumber,
        department: form.department,
        branch: form.department,
        yearOfStudy: form.yearOfStudy,
        currentSemester: form.currentSemester,
        section: form.section,
        avatar: form.avatar || undefined,
      }

      const res = await fetch(`${API}/api/auth/student/setup`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        alert(err.message || "Failed to complete student profile")
        return
      }

      const meRes = await fetch(`${API}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const freshUser = meRes.ok ? await meRes.json() : null

      if (freshUser) {
        localStorage.setItem("user", JSON.stringify(freshUser))
        if (freshUser.username) localStorage.setItem("username", freshUser.username)
        window.dispatchEvent(new CustomEvent("user-profile-updated", { detail: freshUser }))
        document.cookie = "userRole=student; path=/; SameSite=Lax"
        document.cookie = "profileComplete=true; path=/; SameSite=Lax"
      }

      router.replace("/notes")
    } catch (error) {
      console.error(error)
      alert("Something went wrong while saving profile")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isChecking) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background flex justify-center items-start px-4 sm:px-6 py-10 sm:py-16">
      <Card className="w-full max-w-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Student Profile Setup</h1>
          <p className="text-sm text-muted-foreground">
            Complete this once to continue to the app.
          </p>
        </div>

        <div className="rounded-lg bg-secondary/40 p-4 flex items-center gap-3">
          <UserAvatar name={name || "Student"} avatar={form.avatar} size="md" />
          <div className="min-w-0">
            <p className="font-medium truncate">{name || "Student"}</p>
            <p className="text-xs text-muted-foreground truncate">{email}</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="rollNumber">Roll Number</Label>
            <Input
              id="rollNumber"
              value={form.rollNumber}
              onChange={(e) => setForm((prev) => ({ ...prev, rollNumber: e.target.value }))}
            />
          </div>

          <div>
            <Label htmlFor="department">Branch / Department</Label>
            <select
              id="department"
              className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm"
              value={form.department}
              onChange={(e) => setForm((prev) => ({ ...prev, department: e.target.value }))}
            >
              <option value="">Select Department</option>
              {DEPARTMENT_OPTIONS.map((department) => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="yearOfStudy">Year of Study</Label>
            <select
              id="yearOfStudy"
              className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm"
              value={form.yearOfStudy}
              onChange={(e) => handleYearChange(Number(e.target.value))}
            >
              {[1, 2, 3, 4].map((year) => (
                <option key={year} value={year}>Year {year}</option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="currentSemester">Current Semester</Label>
            <select
              id="currentSemester"
              className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm"
              value={form.currentSemester}
              onChange={(e) => setForm((prev) => ({ ...prev, currentSemester: Number(e.target.value) }))}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                <option key={sem} value={sem}>Semester {sem}</option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="section">Section</Label>
            <select
              id="section"
              className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm"
              value={form.section}
              onChange={(e) => setForm((prev) => ({ ...prev, section: e.target.value }))}
            >
              <option value="">Select Section</option>
              {SECTION_OPTIONS.map((section) => (
                <option key={section} value={section}>{section}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="photo">Optional Profile Photo</Label>
            <div className="mt-2 flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => document.getElementById("student-avatar-upload")?.click()}
              >
                <Upload className="w-4 h-4 mr-2" />
                Upload Photo
              </Button>
              <input
                id="student-avatar-upload"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
              />
              <span className="text-xs text-muted-foreground">Max 500KB</span>
            </div>
          </div>
        </div>

        <div className="rounded-md border border-border bg-secondary/20 p-3 text-xs text-muted-foreground">
          Auto-filled from email: admission year <b>{derived.admissionYear}</b>, suggested year <b>{derived.yearOfStudy}</b>,
          suggested semester <b>{derived.currentSemester}</b>. You can edit any value.
        </div>

        <Button className="w-full" onClick={handleSubmit} disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            "Save and Continue"
          )}
        </Button>
      </Card>
    </div>
  )
}
