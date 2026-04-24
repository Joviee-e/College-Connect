"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2, GraduationCap } from "lucide-react"
import SubjectMultiSelect from "@/components/SubjectMultiSelect"
import { auth } from "@/lib/firebase"
import { useAuthReady } from "@/lib/useAuthReady"

import { API_BASE_URL } from "@/lib/api"
const DEPARTMENTS = ["IT", "CS", "EXTC", "MECH", "CIVIL"]

export default function TeacherSetupPage() {
  const router = useRouter()
  const ready = useAuthReady()

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [department, setDepartment] = useState("")
  const [subjects, setSubjects] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isChecking, setIsChecking] = useState(true)

  // 🔒 Verify access + profile state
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
        const API =
          API_BASE_URL

        const res = await fetch(`${API}/api/auth/me`, {
          headers: { Authorization: token },
        })

        if (!res.ok) {
          router.replace("/login")
          return
        }

        const data = await res.json()

        if (data.role !== "teacher") {
          router.replace("/notes")
          return
        }

        if (data.profileComplete) {
          router.replace("/admin")
          return
        }

        setName(data.name || "Teacher")
        setEmail(data.email)
      } catch (err) {
        console.error(err)
        router.replace("/login")
      } finally {
        setIsChecking(false)
      }
    }

    init()
  }, [router, ready])

  const handleSubmit = async () => {
    if (!department || subjects.length === 0) {
      alert("Please select department and at least one subject")
      return
    }

    try {
      setIsSubmitting(true)
      const user = auth.currentUser
      if (!user) return

      const token = await user.getIdToken()
      const API =
        API_BASE_URL

      const res = await fetch(`${API}/api/auth/teacher/setup`, {
        method: "POST",
        headers: {
          Authorization: token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          department,
          subjects,
        }),
      })

      if (!res.ok) {
        const err = await res.json()
        alert(err.message || "Setup failed")
        return
      }

      const meRes = await fetch(`${API}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (meRes.ok) {
        const profile = await meRes.json()
        localStorage.setItem("user", JSON.stringify(profile))
        window.dispatchEvent(new CustomEvent("user-profile-updated", { detail: profile }))
      }
      document.cookie = "userRole=teacher; path=/; SameSite=Lax"
      document.cookie = "profileComplete=true; path=/; SameSite=Lax"

      router.replace("/admin")
    } catch (err) {
      console.error(err)
      alert("Something went wrong")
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
    <div className="min-h-screen bg-background flex justify-center items-start px-6 py-24">
      <Card className="w-full max-w-xl p-8 space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-primary flex items-center justify-center">
            <GraduationCap className="w-7 h-7 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold">Complete Your Teacher Profile</h1>
          <p className="text-sm text-muted-foreground">
            This helps students find verified notes easily
          </p>
        </div>

        {/* Identity */}
        <div className="rounded-lg bg-secondary p-4 space-y-1">
          <p className="text-sm font-medium">{name}</p>
          <p className="text-xs text-muted-foreground">{email}</p>
        </div>

        {/* Department */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Department</label>
          <select
            className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          >
            <option value="">Select Department</option>
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

        {/* Subjects */}
        <div className="space-y-2">
          <label className="text-sm font-medium">
            Subjects You Teach
          </label>
          <SubjectMultiSelect
            value={subjects}
            onChange={setSubjects}
          />
        </div>

        {/* Submit */}
        <Button
          className="w-full"
          onClick={handleSubmit}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            "Continue to Admin Dashboard"
          )}
        </Button>
      </Card>
    </div>
  )
}
