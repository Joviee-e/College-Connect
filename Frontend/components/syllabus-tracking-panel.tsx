"use client"

import { useEffect, useMemo, useState } from "react"
import { Loader2, AlertCircle, BookOpen } from "lucide-react"
import { API_BASE_URL } from "@/lib/api"
import { auth } from "@/lib/firebase"
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts"

interface SubjectProgress {
  subject: string
  totalTopics: number
  completedTopics: number
  progressPercentage: number
}

interface AggregateResponse {
  overallProgress: number
  subjects: SubjectProgress[]
}

interface FiltersState {
  department: string
  year: string
  semester: string
  division: string
}

interface SyllabusTrackingPanelProps {
  className?: string
}

const CHART_COLORS = ["#06b6d4", "#0f172a"]
const DEPARTMENT_OPTIONS = [
  { value: "COMP", label: "Computer Engineering (COMP)" },
  { value: "IT", label: "Information Technology (IT)" },
  { value: "EXTC", label: "Electronics & Telecommunication (EXTC)" },
  { value: "ELEC", label: "Electrical Engineering (ELEC)" },
  { value: "MECH", label: "Mechanical Engineering (MECH)" },
  { value: "CIVIL", label: "Civil Engineering (CIVIL)" },
]
const YEAR_OPTIONS = ["", "FE", "SE", "TE", "BE"]
const SEMESTER_OPTIONS = ["", "1", "2", "3", "4", "5", "6", "7", "8"]
const DIVISION_OPTIONS = ["", "A", "B", "C"]

const DUMMY_DATA: AggregateResponse = {
  overallProgress: 27.5,
  subjects: [
    { subject: "Algorithms", completedTopics: 2, totalTopics: 12, progressPercentage: 16.7 },
    { subject: "Web Technology", completedTopics: 4, totalTopics: 12, progressPercentage: 33.3 },
    { subject: "Database Systems", completedTopics: 5, totalTopics: 15, progressPercentage: 33.3 },
  ],
}

export default function SyllabusTrackingPanel({ className = "" }: SyllabusTrackingPanelProps) {
  const [aggregate, setAggregate] = useState<AggregateResponse>({ overallProgress: 0, subjects: [] })
  const [filters, setFilters] = useState<FiltersState>({
    department: "COMP",
    year: "",
    semester: "",
    division: "",
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [usedFallback, setUsedFallback] = useState(false)

  useEffect(() => {
    const hydrateFilters = async () => {
      const raw = localStorage.getItem("user")
      if (raw) {
        try {
          const parsed = JSON.parse(raw)
          setFilters((prev) => ({
            ...prev,
            department: (parsed?.department || prev.department || "COMP").toString().trim(),
            year: (parsed?.year || parsed?.yearOfStudy || "").toString().trim().toUpperCase(),
            semester: (parsed?.semester || parsed?.currentSemester || "").toString().trim(),
            division: (parsed?.division || parsed?.section || "").toString().trim(),
          }))
        } catch {
          // no-op
        }
      }

      try {
        const token =
          (await auth.currentUser?.getIdToken().catch(() => null)) ||
          localStorage.getItem("authToken")
        if (!token) return

        const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (!res.ok) return
        const profile = await res.json()
        setFilters((prev) => ({
          ...prev,
          department: (profile?.department || prev.department || "COMP").toString().trim(),
          year: (profile?.year || profile?.yearOfStudy || prev.year || "").toString().trim().toUpperCase(),
          semester: (profile?.semester || profile?.currentSemester || prev.semester || "").toString().trim(),
          division: (profile?.division || profile?.section || prev.division || "").toString().trim(),
        }))
      } catch {
        // no-op
      }
    }

    void hydrateFilters()
  }, [])

  useEffect(() => {
    const fetchAggregate = async () => {
      try {
        setLoading(true)
        setError(null)

        const token =
          (await auth.currentUser?.getIdToken().catch(() => null)) ||
          localStorage.getItem("authToken")
        if (!token) {
          setAggregate(DUMMY_DATA)
          setUsedFallback(true)
          return
        }

        const params = new URLSearchParams()
        params.set("department", filters.department || "")
        params.set("year", filters.year || "")
        params.set("semester", filters.semester || "")
        if (filters.division) {
          params.set("division", filters.division)
        }

        const res = await fetch(`${API_BASE_URL}/api/syllabus/aggregate?${params.toString()}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (!res.ok) {
          throw new Error("Failed")
        }

        const data = await res.json()
        const subjects = Array.isArray(data?.subjects)
          ? data.subjects.map((entry: any) => ({
              subject: entry.subject || "Unknown",
              totalTopics: Number(entry.totalTopics ?? 0),
              completedTopics: Number(entry.completedTopics ?? 0),
              progressPercentage: Number(entry.progressPercentage ?? entry.progress ?? 0),
            }))
          : []

        if (subjects.length === 0) {
          setAggregate(DUMMY_DATA)
          setUsedFallback(true)
          return
        }

        setAggregate({
          overallProgress: Number(data?.overallProgress ?? 0),
          subjects,
        })
        setUsedFallback(false)
      } catch (err) {
        console.error("Error fetching syllabus aggregate:", err)
        setError("Failed to load syllabus progress")
        setAggregate(DUMMY_DATA)
        setUsedFallback(true)
      } finally {
        setLoading(false)
      }
    }

    void fetchAggregate()
  }, [filters.department, filters.year, filters.semester, filters.division])

  useEffect(() => {
    const refetchTrigger = () => {
      setFilters((prev) => ({ ...prev }))
    }

    const onFocus = () => refetchTrigger()
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refetchTrigger()
      }
    }

    window.addEventListener("syllabus-updated", refetchTrigger as EventListener)
    window.addEventListener("focus", onFocus)
    document.addEventListener("visibilitychange", onVisibility)

    return () => {
      window.removeEventListener("syllabus-updated", refetchTrigger as EventListener)
      window.removeEventListener("focus", onFocus)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [])

  const overall = useMemo(() => {
    const value = Number(aggregate.overallProgress || 0)
    return Number(Math.max(0, Math.min(100, value)).toFixed(1))
  }, [aggregate.overallProgress])

  const chartData = useMemo(
    () => [
      { name: "Completed", value: overall },
      { name: "Remaining", value: Number((100 - overall).toFixed(1)) },
    ],
    [overall]
  )

  const onFilterChange = (key: keyof FiltersState, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  return (
    <div className={`rounded-2xl border border-border bg-card p-4 ${className}`}>
      <div className="mb-4 flex items-center gap-2">
        <BookOpen className="h-5 w-5 text-primary" />
        <h3 className="font-semibold">Class Syllabus Stats</h3>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2">
        <select
          value={filters.department}
          onChange={(e) => onFilterChange("department", e.target.value)}
          className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
        >
          {DEPARTMENT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          value={filters.year}
          onChange={(e) => onFilterChange("year", e.target.value)}
          className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
        >
          <option value="">All Years</option>
          {YEAR_OPTIONS.filter(Boolean).map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>

        <select
          value={filters.semester}
          onChange={(e) => onFilterChange("semester", e.target.value)}
          className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
        >
          <option value="">All Semesters</option>
          {SEMESTER_OPTIONS.filter(Boolean).map((sem) => (
            <option key={sem} value={sem}>
              Semester {sem}
            </option>
          ))}
        </select>

        <select
          value={filters.division}
          onChange={(e) => onFilterChange("division", e.target.value)}
          className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
        >
          <option value="">All Divisions</option>
          {DIVISION_OPTIONS.filter(Boolean).map((div) => (
            <option key={div} value={div}>
              Division {div}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <div className="flex gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-xl border border-border bg-background p-3">
            <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Overall completion</p>
            <div className="relative mx-auto h-44 w-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={46}
                    outerRadius={70}
                    dataKey="value"
                    stroke="none"
                  >
                    {chartData.map((_, idx) => (
                      <Cell key={`cell-${idx}`} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <p className="text-2xl font-bold">{overall}%</p>
                  <p className="text-xs text-muted-foreground">Overall</p>
                </div>
              </div>
            </div>
            {usedFallback && (
              <p className="mt-2 text-center text-xs text-muted-foreground">Showing sample data until class data is available</p>
            )}
          </div>

          <div className="space-y-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Subject-wise progress</p>
            {aggregate.subjects.map((item, idx) => (
              <div key={`${item.subject}-${idx}`} className="space-y-1 rounded-lg border border-border bg-background p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{item.subject}</span>
                  <span className="text-muted-foreground">{item.progressPercentage.toFixed(1)}%</span>
                </div>
                <div className="h-2 rounded-full bg-secondary">
                  <div
                    className="h-2 rounded-full bg-cyan-500"
                    style={{ width: `${Math.max(0, Math.min(100, item.progressPercentage))}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {item.completedTopics}/{item.totalTopics} topics
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
