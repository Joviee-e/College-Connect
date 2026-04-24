"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import { useAuth } from "@/hooks/use-auth"
import styles from "./SmartAttendanceTracker.module.css"

import { API_BASE_URL } from "@/lib/api"
const API_BASE = `${API_BASE_URL}/api`
const DAY_KEYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const
const STATUS_OPTIONS = ["present", "absent", "late", "cancelled", "substituted", "extra"] as const
const SESSION_TYPE_OPTIONS = ["lecture", "lab", "seminar", "workshop", "tutorial", "other"] as const
const DAY_OVERRIDE_OPTIONS = ["holiday", "no_class", "leave", "event"] as const
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

type DayKey = (typeof DAY_KEYS)[number]
type AttendanceStatus = (typeof STATUS_OPTIONS)[number]
type SessionType = (typeof SESSION_TYPE_OPTIONS)[number]
type DayOverrideStatus = (typeof DAY_OVERRIDE_OPTIONS)[number]
type StripStatus = "present" | "absent" | "late" | "holiday" | "no_class"

type TimetableSession = { subject: string; start: string; end: string; note: string }
type TimetableDays = Record<DayKey, TimetableSession[]>
type TimetableResponse = { userId: string; days?: Partial<Record<DayKey, TimetableSession[]>> }
type LocalUser = {
  name?: string
  email?: string
  avatar?: string
  photoURL?: string
  rollNumber?: string
  roll_no?: string
  roll?: string
  branch?: string
  department?: string
  semester?: string | number
  currentSemester?: string | number
  year?: string | number
  yearOfStudy?: string | number
  section?: string
}

type AttendanceRecord = {
  id: string
  userId: string
  date: string
  subject: string
  actualSubject?: string
  originalSubject?: string
  isSubstituted?: boolean
  sessionType?: string
  startTime: string
  endTime: string
  status: AttendanceStatus
  note?: string
}

type DayOverrideRecord = { id: string; userId: string; date: string; status: DayOverrideStatus; note?: string }
type StripDay = { date: string; day: number; status: StripStatus; rawStatus: string; sessions: number; isToday: boolean }

type PlanDraft = {
  actualSubject: string
  originalSubject: string
  isSubstituted: boolean
  status: AttendanceStatus
  sessionType: SessionType
  note: string
}

type HistoryDraft = {
  actualSubject: string
  originalSubject: string
  isSubstituted: boolean
  sessionType: SessionType
  startTime: string
  endTime: string
  status: AttendanceStatus
  note: string
}

type MarkAttendanceInput = {
  date: string
  startTime: string
  endTime: string
  status: AttendanceStatus
  actualSubject: string
  originalSubject?: string
  isSubstituted?: boolean
  sessionType: SessionType
  note?: string
}

const buildEmptyDays = (): TimetableDays => DAY_KEYS.reduce((acc, day) => ({ ...acc, [day]: [] }), {} as TimetableDays)
const toISO = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const parseMinutes = (time: string): number => {
  const [h, m] = time.split(":").map(Number)
  return Number.isNaN(h) || Number.isNaN(m) ? 0 : h * 60 + m
}
const formatDuration = (start: string, end: string): string => {
  const diff = Math.max(parseMinutes(end) - parseMinutes(start), 0)
  const h = Math.floor(diff / 60)
  const m = diff % 60
  if (h && m) return `${h}h ${m}m`
  if (h) return `${h}h`
  return `${m}m`
}
const formatHumanDate = (date: string): string => new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" })
const prettify = (v: string): string => v.split("_").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ")
const normalizeSessionType = (v?: string): SessionType => (SESSION_TYPE_OPTIONS.includes((v || "").toLowerCase() as SessionType) ? ((v || "").toLowerCase() as SessionType) : "lecture")
const normalizeStatus = (v?: string): AttendanceStatus => (STATUS_OPTIONS.includes((v || "").toLowerCase() as AttendanceStatus) ? ((v || "").toLowerCase() as AttendanceStatus) : "present")
const mapOverrideToStripStatus = (status: string): StripStatus => (status === "no_class" ? "no_class" : "holiday")
const getStripStatus = (rows: AttendanceRecord[]): StripStatus => {
  if (!rows.length) return "no_class"
  if (rows.some((r) => r.status === "late" || (r.note || "").toLowerCase().includes("late"))) return "late"
  if (rows.some((r) => ["present", "substituted", "extra"].includes(r.status))) return "present"
  if (rows.some((r) => r.status === "absent")) return "absent"
  if (rows.some((r) => r.status === "cancelled")) return "holiday"
  return "no_class"
}
const calcMissableAtTarget = (present: number, total: number, targetPct: number): number => {
  const ratio = targetPct / 100
  if (total <= 0 || present / total < ratio) return 0
  return Math.max(Math.floor(present / ratio - total), 0)
}
const calcNeededAtTarget = (present: number, total: number, targetPct: number): number => {
  const ratio = targetPct / 100
  if (total <= 0 || present / total >= ratio) return 0
  return Math.max(Math.ceil((ratio * total - present) / (1 - ratio)), 0)
}

export default function SmartAttendanceTracker() {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.uid || null
  const now = useMemo(() => new Date(), [])

  const [selectedMonth, setSelectedMonth] = useState(now.getMonth())
  const [selectedYear, setSelectedYear] = useState(now.getFullYear())
  const [selectedDate, setSelectedDate] = useState(toISO(now))

  const [loading, setLoading] = useState(true)
  const [savingTimetable, setSavingTimetable] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [days, setDays] = useState<TimetableDays>(buildEmptyDays)
  const [allRecords, setAllRecords] = useState<AttendanceRecord[]>([])
  const [historyRecords, setHistoryRecords] = useState<AttendanceRecord[]>([])
  const [dayOverrides, setDayOverrides] = useState<Record<string, DayOverrideRecord>>({})

  const [showTimetableEditor, setShowTimetableEditor] = useState(false)
  const [showAddSession, setShowAddSession] = useState(false)

  const [planDrafts, setPlanDrafts] = useState<Record<string, PlanDraft>>({})
  const [editDrafts, setEditDrafts] = useState<Record<string, HistoryDraft>>({})

  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [sortMode, setSortMode] = useState<"latest" | "oldest">("latest")

  const [overrideStatus, setOverrideStatus] = useState<"" | DayOverrideStatus>("")
  const [overrideNote, setOverrideNote] = useState("")

  const [extraSession, setExtraSession] = useState({
    date: toISO(now),
    actualSubject: "",
    originalSubject: "",
    isSubstituted: false,
    startTime: "",
    endTime: "",
    status: "extra" as AttendanceStatus,
    sessionType: "lecture" as SessionType,
    note: "",
  })

  const years = useMemo(() => {
    const current = new Date().getFullYear()
    return Array.from({ length: 6 }, (_, idx) => current - 4 + idx)
  }, [])

  const [profileData, setProfileData] = useState<LocalUser | null>(null)

  const profile = useMemo(() => {
    let localUser: LocalUser = profileData || {}
    try {
      const raw = localStorage.getItem("user")
      if (!profileData) localUser = raw ? (JSON.parse(raw) as LocalUser) : {}
    } catch {}

    const yearValue = localUser.yearOfStudy ?? localUser.year
    const semesterValue = localUser.currentSemester ?? localUser.semester
    const semesterYear =
      semesterValue || yearValue
        ? `Sem ${semesterValue || "--"} / Year ${yearValue || "--"}`
        : "--"

    return {
      name: localUser.name || user?.displayName || "Student",
      email: localUser.email || user?.email || "--",
      avatar: localUser.avatar || localUser.photoURL || user?.photoURL || "",
      roll: localUser.rollNumber || localUser.roll_no || localUser.roll || "--",
      branch: localUser.branch || localUser.department || "--",
      semester: semesterYear,
      section: localUser.section || "--",
    }
  }, [profileData, user?.displayName, user?.email, user?.photoURL])

  const selectedDayKey = useMemo<DayKey>(() => {
    const day = new Date(`${selectedDate}T00:00:00`).toLocaleDateString("en-US", { weekday: "long" }).toLowerCase() as DayKey
    return DAY_KEYS.includes(day) ? day : "monday"
  }, [selectedDate])

  const plannedSessions = useMemo(() => days[selectedDayKey] || [], [days, selectedDayKey])
  const selectedDateRecords = useMemo(() => allRecords.filter((r) => r.date === selectedDate), [allRecords, selectedDate])
  const selectedOverride = dayOverrides[selectedDate]
  const dayOverrideActive = Boolean(selectedOverride)

  const subjectOptions = useMemo(() => {
    const set = new Set<string>()
    DAY_KEYS.forEach((day) => (days[day] || []).forEach((s) => set.add(s.subject)))
    allRecords.forEach((r) => {
      if (r.subject) set.add(r.subject)
      if (r.actualSubject) set.add(r.actualSubject)
      if (r.originalSubject) set.add(r.originalSubject)
    })
    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b))
  }, [days, allRecords])

  const statCards = useMemo(() => {
    const positive = ["present", "substituted", "extra", "late"]
    const considered = allRecords.filter((r) => positive.includes(r.status) || r.status === "absent")
    const attended = allRecords.filter((r) => positive.includes(r.status)).length
    const absent = considered.filter((r) => r.status === "absent").length
    const percentage = considered.length > 0 ? ((attended / considered.length) * 100).toFixed(1) : "0.0"

    const uniqueDays = new Set(allRecords.map((r) => r.date)).size
    const avgSessions = uniqueDays > 0 ? (allRecords.length / uniqueDays).toFixed(1) : "0.0"

    const bySubject: Record<string, { total: number; present: number }> = {}
    allRecords.forEach((r) => {
      const subject = (r.actualSubject || r.subject || "Unknown").trim() || "Unknown"
      if (!bySubject[subject]) bySubject[subject] = { total: 0, present: 0 }
      if (r.status !== "cancelled") bySubject[subject].total += 1
      if (positive.includes(r.status)) bySubject[subject].present += 1
    })

    const subjectsBelow = Object.values(bySubject).filter((s) => s.total > 0 && (s.present / s.total) * 100 < 75).length
    return {
      totalAttended: attended,
      percentage,
      avgSessions,
      subjectsBelow,
      presentCount: attended,
      absentCount: absent,
      totalSessions: considered.length,
      canMiss75: calcMissableAtTarget(attended, considered.length, 75),
      canMiss85: calcMissableAtTarget(attended, considered.length, 85),
    }
  }, [allRecords])

  const calculatorRows = useMemo(() => {
    const positive = ["present", "substituted", "extra", "late"]
    const bySubject: Record<string, { total: number; present: number }> = {}

    allRecords.forEach((r) => {
      const subject = (r.actualSubject || r.subject || "Unknown").trim() || "Unknown"
      if (!bySubject[subject]) bySubject[subject] = { total: 0, present: 0 }
      if (r.status !== "cancelled") bySubject[subject].total += 1
      if (positive.includes(r.status)) bySubject[subject].present += 1
    })

    return Object.entries(bySubject)
      .map(([subject, s]) => ({
        subject,
        total: s.total,
        present: s.present,
        percentage: s.total > 0 ? (s.present / s.total) * 100 : 0,
        canMiss75: calcMissableAtTarget(s.present, s.total, 75),
        need75: calcNeededAtTarget(s.present, s.total, 75),
        canMiss85: calcMissableAtTarget(s.present, s.total, 85),
        need85: calcNeededAtTarget(s.present, s.total, 85),
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject))
  }, [allRecords])

  const filteredHistory = useMemo(() => {
    let rows = [...historyRecords]
    if (statusFilter !== "all") rows = rows.filter((r) => r.status === statusFilter)

    if (query.trim()) {
      const q = query.trim().toLowerCase()
      rows = rows.filter((r) => (r.actualSubject || r.subject || "").toLowerCase().includes(q) || r.date.toLowerCase().includes(q) || (r.note || "").toLowerCase().includes(q))
    }

    rows.sort((a, b) => {
      const left = `${a.date} ${a.startTime}`
      const right = `${b.date} ${b.startTime}`
      return sortMode === "latest" ? right.localeCompare(left) : left.localeCompare(right)
    })

    return rows
  }, [historyRecords, query, sortMode, statusFilter])

  const weekStrip = useMemo<StripDay[]>(() => {
    const base = new Date(`${selectedDate}T00:00:00`)
    if (Number.isNaN(base.getTime())) return []
    const dayIndex = base.getDay()
    const mondayOffset = dayIndex === 0 ? -6 : 1 - dayIndex
    const monday = new Date(base)
    monday.setDate(base.getDate() + mondayOffset)
    const todayISO = toISO(new Date())

    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(monday)
      d.setDate(monday.getDate() + idx)
      const date = toISO(d)
      const rows = allRecords.filter((r) => r.date === date)
      const override = dayOverrides[date]

      if (override) {
        return {
          date,
          day: d.getDate(),
          status: mapOverrideToStripStatus(override.status),
          rawStatus: override.status,
          sessions: rows.length,
          isToday: date === todayISO,
        }
      }

      const status = getStripStatus(rows)
      return { date, day: d.getDate(), status, rawStatus: status, sessions: rows.length, isToday: date === todayISO }
    })
  }, [allRecords, dayOverrides, selectedDate])

  const weekLabel = useMemo(() => {
    if (!weekStrip.length) return ""
    const start = new Date(`${weekStrip[0].date}T00:00:00`)
    const end = new Date(`${weekStrip[weekStrip.length - 1].date}T00:00:00`)
    const startLabel = start.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    const endLabel = end.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    return `${startLabel} - ${endLabel}`
  }, [weekStrip])

  const recentHistory = useMemo(() => {
    const rows = [...allRecords]
    rows.sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`))
    return rows.slice(0, 10)
  }, [allRecords])

  const subjectBreakdown = useMemo(() => {
    return calculatorRows.map((row) => {
      const pct = row.percentage
      const status = pct >= 90 ? "excellent" : pct >= 75 ? "safe" : pct >= 65 ? "warning" : "critical"
      return { ...row, status }
    })
  }, [calculatorRows])

  const fetchTimetable = async (uid: string): Promise<void> => {
    const res = await fetch(`${API_BASE}/timetable/${uid}`)
    if (!res.ok) throw new Error("Failed to fetch timetable")
    const data: TimetableResponse = await res.json()
    setDays({ ...buildEmptyDays(), ...(data.days || {}) })
  }

  const fetchAllRecords = async (uid: string): Promise<void> => {
    const res = await fetch(`${API_BASE}/attendance/history/${uid}?all=true`)
    if (!res.ok) throw new Error("Failed to fetch attendance records")
    const data: AttendanceRecord[] = await res.json()
    setAllRecords(data || [])

    const drafts: Record<string, HistoryDraft> = {}
    ;(data || []).forEach((r) => {
      const actual = r.actualSubject || r.subject || ""
      drafts[r.id] = {
        actualSubject: actual,
        originalSubject: r.originalSubject || "",
        isSubstituted: Boolean(r.isSubstituted) || Boolean(r.originalSubject && r.originalSubject !== actual),
        sessionType: normalizeSessionType(r.sessionType),
        startTime: r.startTime,
        endTime: r.endTime,
        status: normalizeStatus(r.status),
        note: r.note || "",
      }
    })
    setEditDrafts(drafts)
  }

  const fetchDayOverrides = async (uid: string): Promise<void> => {
    const res = await fetch(`${API_BASE}/attendance/day-override/${uid}`)
    if (!res.ok) throw new Error("Failed to fetch day overrides")
    const data = (await res.json()) as DayOverrideRecord[]
    const map: Record<string, DayOverrideRecord> = {}
    ;(data || []).forEach((o) => {
      map[o.date] = o
    })
    setDayOverrides(map)
  }

  const fetchUserProfile = async (): Promise<void> => {
    if (!user) return
    const token = await user.getIdToken()
    const res = await fetch(`${API_BASE}/user/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) throw new Error("Failed to fetch profile")
    const data = (await res.json()) as LocalUser
    setProfileData(data)

    try {
      const existingRaw = localStorage.getItem("user")
      const existing = existingRaw ? JSON.parse(existingRaw) : {}
      localStorage.setItem("user", JSON.stringify({ ...existing, ...data }))
    } catch {}
  }

  const reloadAll = async (): Promise<void> => {
    if (!userId) return
    setLoading(true)
    setError("")
    try {
      await Promise.all([fetchUserProfile(), fetchTimetable(userId), fetchAllRecords(userId), fetchDayOverrides(userId)])
      setSuccess("")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load attendance tracker")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (authLoading || !userId) {
      if (!authLoading) setLoading(false)
      return
    }
    void reloadAll()
  }, [authLoading, userId])

  useEffect(() => {
    const onProfileUpdated = () => {
      if (!userId) return
      void fetchUserProfile()
    }
    window.addEventListener("user-profile-updated", onProfileUpdated as EventListener)
    return () => {
      window.removeEventListener("user-profile-updated", onProfileUpdated as EventListener)
    }
  }, [userId, user])

  useEffect(() => {
    const month = String(selectedMonth + 1).padStart(2, "0")
    setHistoryRecords(allRecords.filter((r) => r.date.startsWith(`${selectedYear}-${month}-`)))
  }, [allRecords, selectedMonth, selectedYear])

  useEffect(() => {
    const override = dayOverrides[selectedDate]
    setOverrideStatus(override?.status || "")
    setOverrideNote(override?.note || "")

    const prefills: Record<string, PlanDraft> = {}
    plannedSessions.forEach((session, idx) => {
      const found = selectedDateRecords.find((r) => r.startTime === session.start && r.endTime === session.end)
      const actual = found?.actualSubject || found?.subject || session.subject
      prefills[`${selectedDate}::${idx}`] = {
        actualSubject: actual,
        originalSubject: found?.originalSubject || session.subject,
        isSubstituted: Boolean(found?.isSubstituted) || actual !== session.subject,
        status: normalizeStatus(found?.status),
        sessionType: normalizeSessionType(found?.sessionType),
        note: found?.note || session.note || "",
      }
    })
    setPlanDrafts(prefills)
  }, [dayOverrides, plannedSessions, selectedDate, selectedDateRecords])

  const saveTimetable = async (): Promise<void> => {
    if (!userId) return
    setSavingTimetable(true)
    setError("")
    setSuccess("")
    try {
      const res = await fetch(`${API_BASE}/timetable/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, days }),
      })
      if (!res.ok) throw new Error("Failed to save timetable")
      await fetchTimetable(userId)
      setSuccess("Timetable saved")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save timetable")
    } finally {
      setSavingTimetable(false)
    }
  }

  const addTimetableSession = (day: DayKey): void => setDays((p) => ({ ...p, [day]: [...(p[day] || []), { subject: "", start: "", end: "", note: "" }] }))

  const updateTimetableSession = (day: DayKey, idx: number, key: keyof TimetableSession, value: string): void => {
    setDays((p) => {
      const next = [...(p[day] || [])]
      next[idx] = { ...next[idx], [key]: value }
      return { ...p, [day]: next }
    })
  }

  const removeTimetableSession = (day: DayKey, idx: number): void => {
    setDays((p) => {
      const next = [...(p[day] || [])]
      next.splice(idx, 1)
      return { ...p, [day]: next }
    })
  }

  const openDateForMarking = (date: string): void => {
    if (!date) return
    setSelectedDate(date)
    setExtraSession((p) => ({ ...p, date }))
    setShowAddSession(true)

    const parsed = new Date(`${date}T00:00:00`)
    if (!Number.isNaN(parsed.getTime())) {
      setSelectedMonth(parsed.getMonth())
      setSelectedYear(parsed.getFullYear())
    }
  }

  const shiftWeek = (delta: number): void => {
    const parsed = new Date(`${selectedDate}T00:00:00`)
    if (Number.isNaN(parsed.getTime())) return
    parsed.setDate(parsed.getDate() + delta * 7)
    openDateForMarking(toISO(parsed))
  }

  const markAttendance = async (input: MarkAttendanceInput): Promise<void> => {
    if (!userId) return
    if (!input.actualSubject.trim()) {
      setError("Subject is required")
      return
    }

    setError("")
    setSuccess("")
    try {
      const res = await fetch(`${API_BASE}/attendance/mark`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          date: input.date,
          subject: input.actualSubject.trim(),
          actualSubject: input.actualSubject.trim(),
          originalSubject: input.originalSubject || "",
          isSubstituted: Boolean(input.isSubstituted),
          sessionType: input.sessionType,
          startTime: input.startTime,
          endTime: input.endTime,
          status: input.status,
          note: input.note || "",
        }),
      })

      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(payload.error || "Failed to mark attendance")
      }

      await fetchAllRecords(userId)
      setSuccess("Attendance saved")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark attendance")
    }
  }

  const saveDayOverride = async (): Promise<void> => {
    if (!userId) return
    setError("")
    setSuccess("")

    try {
      const res = await fetch(`${API_BASE}/attendance/day-override`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, date: selectedDate, status: overrideStatus || "clear", note: overrideNote }),
      })

      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(payload.error || "Failed to save day override")
      }

      await fetchDayOverrides(userId)
      setSuccess(overrideStatus ? "Day override saved" : "Day override cleared")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save day override")
    }
  }

  const saveExtraSession = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    if (!extraSession.actualSubject || !extraSession.startTime || !extraSession.endTime) {
      setError("Session needs subject, start time, and end time")
      return
    }

    await markAttendance({
      date: extraSession.date,
      actualSubject: extraSession.actualSubject,
      originalSubject: extraSession.originalSubject,
      isSubstituted: extraSession.isSubstituted,
      sessionType: extraSession.sessionType,
      startTime: extraSession.startTime,
      endTime: extraSession.endTime,
      status: extraSession.status,
      note: extraSession.note,
    })

    setExtraSession((p) => ({ ...p, actualSubject: "", originalSubject: "", isSubstituted: false, startTime: "", endTime: "", note: "" }))
  }

  const markPlannedSession = async (session: TimetableSession, key: string): Promise<void> => {
    const d = planDrafts[key]
    if (!d) return

    await markAttendance({
      date: selectedDate,
      actualSubject: d.actualSubject,
      originalSubject: d.isSubstituted ? d.originalSubject : "",
      isSubstituted: d.isSubstituted,
      sessionType: d.sessionType,
      startTime: session.start,
      endTime: session.end,
      status: d.status,
      note: d.note,
    })
  }

  const updateHistoryRecord = async (recordId: string): Promise<void> => {
    if (!userId) return
    const d = editDrafts[recordId]
    if (!d) return

    setError("")
    setSuccess("")
    try {
      const res = await fetch(`${API_BASE}/attendance/update/${recordId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: d.actualSubject,
          actualSubject: d.actualSubject,
          originalSubject: d.isSubstituted ? d.originalSubject : "",
          isSubstituted: d.isSubstituted,
          sessionType: d.sessionType,
          startTime: d.startTime,
          endTime: d.endTime,
          status: d.status,
          note: d.note,
        }),
      })
      if (!res.ok) throw new Error("Failed to update attendance record")

      await fetchAllRecords(userId)
      setSuccess("Attendance record updated")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update attendance record")
    }
  }

  const downloadReport = (): void => {
    const header = ["Date", "Original Subject", "Actual Subject", "Substituted", "Session Type", "Time", "Status", "Duration", "Note"]
    const lines = filteredHistory.map((r) => {
      const actual = r.actualSubject || r.subject || ""
      const original = r.originalSubject || ""
      const values = [
        r.date,
        original,
        actual,
        Boolean(r.isSubstituted) ? "Yes" : "No",
        prettify(normalizeSessionType(r.sessionType)),
        `${r.startTime}-${r.endTime}`,
        prettify(r.status),
        formatDuration(r.startTime, r.endTime),
        (r.note || "").replace(/"/g, '""'),
      ]
      return values.map((v) => `"${v}"`).join(",")
    })

    const csv = [header.join(","), ...lines].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `attendance-${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!userId && !authLoading) return <div className={styles.wrapper}>Sign in to use attendance tracker.</div>

  return (
    <div className={styles.wrapper}>
      {loading ? <p className={styles.message}>Loading attendance data...</p> : null}
      {error ? <p className={`${styles.message} ${styles.error}`}>{error}</p> : null}
      {success ? <p className={`${styles.message} ${styles.success}`}>{success}</p> : null}

      <section className={styles.dashboardHeader}>
        <div>
          <h2 className={styles.pageTitle}>Attendance</h2>
          <p className={styles.pageSubtitle}>Manage and track your academic presence across semesters</p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.secondaryBtn} onClick={downloadReport}>Report</button>
          <button className={styles.primaryBtn} onClick={() => setShowAddSession((v) => !v)}>{showAddSession ? "Close Manual Session" : "Manual Session"}</button>
        </div>
      </section>

      <section className={styles.profileCard}>
        <div className={styles.profileBody}>
          {profile.avatar ? <img className={styles.avatar} src={profile.avatar} alt={profile.name} /> : <div className={styles.avatarFallback}>{profile.name.slice(0, 1).toUpperCase()}</div>}
          <div className={styles.profileMeta}>
            <div className={styles.profileNameRow}>
              <p className={styles.studentName}>{profile.name}</p>
              <span className={styles.activeBadge}>ACTIVE</span>
            </div>
            <p className={styles.profilePrimary}>ID: {profile.roll} • {profile.branch}</p>
            <p className={styles.profileSecondary}>Semester {profile.semester.replace("Sem ", "")} • Campus {profile.section}</p>
          </div>
        </div>
      </section>

      <section className={styles.statsRow}>
        <article className={styles.metricCard}>
          <p>Overall Attendance</p>
          <h3>{statCards.percentage}%</h3>
          <div className={styles.progressTrack}><span style={{ width: `${Math.min(Number(statCards.percentage), 100)}%` }} /></div>
        </article>
        <article className={styles.metricCard}>
          <p>Total Sessions</p>
          <h3>{statCards.totalSessions}</h3>
          <small>{statCards.presentCount} Present, {statCards.absentCount} Absent</small>
        </article>
        <article className={`${styles.metricCard} ${styles.warningMetric}`}>
          <p>Safety Margin</p>
          <h3>{statCards.canMiss75}</h3>
          <small>Required 75% | Buffer {statCards.canMiss85} at 85%</small>
        </article>
      </section>

      <section className={styles.controlBar}>
        <div className={styles.monthControls}>
          <select className={styles.input} value={selectedMonth} onChange={(e) => setSelectedMonth(Number(e.target.value))}>{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select>
          <select className={styles.input} value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
          <input className={styles.input} type="date" value={selectedDate} onChange={(e) => openDateForMarking(e.target.value)} title="Go to date" />
          <button className={styles.secondaryBtn} onClick={() => shiftWeek(-1)} title="Previous week">‹</button>
          <strong className={styles.weekRange}>{weekLabel}</strong>
          <button className={styles.secondaryBtn} onClick={() => shiftWeek(1)} title="Next week">›</button>
          <button className={styles.secondaryBtn} onClick={() => void reloadAll()} title="Refresh">↻</button>
        </div>
        <div className={styles.controlActions}>
          <button className={styles.secondaryBtn} onClick={() => setShowTimetableEditor((v) => !v)}>{showTimetableEditor ? "Hide Timetable" : "Setup Timetable"}</button>
          <button className={styles.primaryBtn} onClick={() => setShowAddSession((v) => !v)}>{showAddSession ? "Close Add Session" : "Add Session"}</button>
        </div>
      </section>

      <section className={styles.panelCard}>
        <div className={styles.sectionHead}><h3>Day-Level Event</h3><button className={styles.primaryBtn} onClick={() => void saveDayOverride()}>Save Day Status</button></div>
        <div className={styles.formGrid}>
          <select className={styles.input} value={overrideStatus} onChange={(e) => setOverrideStatus((e.target.value as DayOverrideStatus) || "")}>
            <option value="">Normal Day (No Override)</option>
            {DAY_OVERRIDE_OPTIONS.map((s) => <option key={s} value={s}>{prettify(s)}</option>)}
          </select>
          <input className={styles.inputWide} placeholder="Day note (optional)" value={overrideNote} onChange={(e) => setOverrideNote(e.target.value)} />
        </div>
        {dayOverrideActive ? <p className={styles.overrideInfo}>Day override active: {prettify(selectedOverride.status)}. Session marking is disabled.</p> : null}
      </section>

      <section className={styles.stripCard}>
        <div className={styles.sectionHead}><h3>Weekly Attendance View</h3></div>
        <div className={styles.weekRow}>
          {weekStrip.map((day) => (
            <button key={day.date} className={`${styles.weekDayCard} ${styles[`status_${day.status}`]} ${day.isToday ? styles.todayCard : ""}`} title={`${formatHumanDate(day.date)} | ${prettify(day.rawStatus)} | ${day.sessions} session(s)`} onClick={() => openDateForMarking(day.date)}>
              <span>{new Date(`${day.date}T00:00:00`).toLocaleDateString("en-US", { weekday: "short" }).toUpperCase()}</span>
              <strong>{day.day}</strong>
              <small>{day.isToday ? "Today" : prettify(day.rawStatus)}</small>
            </button>
          ))}
        </div>
        <p className={styles.selectedMeta}>Selected: <strong>{formatHumanDate(selectedDate)}</strong> <button className={styles.linkInline} onClick={() => setShowAddSession(true)}>Mark attendance for this date</button></p>
      </section>

      {showAddSession ? (
        <section className={styles.panelCard}>
          <h3>Add Extra Session</h3>
          <form className={styles.formGrid} onSubmit={(e) => void saveExtraSession(e)}>
            <input className={styles.input} type="date" value={extraSession.date} onChange={(e) => setExtraSession((p) => ({ ...p, date: e.target.value }))} disabled={dayOverrideActive} />
            <input className={styles.input} placeholder="Subject" value={extraSession.actualSubject} onChange={(e) => setExtraSession((p) => ({ ...p, actualSubject: e.target.value }))} disabled={dayOverrideActive} />
            <input className={styles.input} placeholder="Original Subject (optional)" value={extraSession.originalSubject} onChange={(e) => setExtraSession((p) => ({ ...p, originalSubject: e.target.value }))} disabled={dayOverrideActive} />
            <input className={styles.input} type="time" value={extraSession.startTime} onChange={(e) => setExtraSession((p) => ({ ...p, startTime: e.target.value }))} disabled={dayOverrideActive} />
            <input className={styles.input} type="time" value={extraSession.endTime} onChange={(e) => setExtraSession((p) => ({ ...p, endTime: e.target.value }))} disabled={dayOverrideActive} />
            <select className={styles.input} value={extraSession.sessionType} onChange={(e) => setExtraSession((p) => ({ ...p, sessionType: e.target.value as SessionType }))} disabled={dayOverrideActive}>{SESSION_TYPE_OPTIONS.map((t) => <option key={t} value={t}>{prettify(t)}</option>)}</select>
            <select className={styles.input} value={extraSession.status} onChange={(e) => setExtraSession((p) => ({ ...p, status: e.target.value as AttendanceStatus }))} disabled={dayOverrideActive}>{STATUS_OPTIONS.map((s) => <option key={s} value={s}>{prettify(s)}</option>)}</select>
            <input className={styles.inputWide} placeholder="Note" value={extraSession.note} onChange={(e) => setExtraSession((p) => ({ ...p, note: e.target.value }))} disabled={dayOverrideActive} />
            <button className={styles.primaryBtn} type="submit" disabled={dayOverrideActive}>Save Extra Session</button>
          </form>

          <div className={styles.plannedBox}>
            <h4>Timetable Sessions for Selected Date</h4>
            {plannedSessions.length === 0 ? <p className={styles.subtle}>No timetable sessions for this day.</p> : null}
            {plannedSessions.map((session, index) => {
              const key = `${selectedDate}::${index}`
              const d = planDrafts[key] || { actualSubject: session.subject, originalSubject: session.subject, isSubstituted: false, status: "present" as AttendanceStatus, sessionType: "lecture" as SessionType, note: session.note || "" }
              return (
                <div key={key} className={styles.planRow}>
                  <div className={styles.planBase}><strong>{session.subject}</strong><span>{session.start} - {session.end}</span></div>
                  <button className={styles.secondaryBtn} onClick={() => setPlanDrafts((p) => ({ ...p, [key]: { ...d, isSubstituted: !d.isSubstituted, actualSubject: !d.isSubstituted ? d.actualSubject : session.subject } }))} disabled={dayOverrideActive}>Substitute Subject</button>
                  {d.isSubstituted ? (
                    <select className={styles.input} value={d.actualSubject} onChange={(e) => setPlanDrafts((p) => ({ ...p, [key]: { ...d, actualSubject: e.target.value } }))} disabled={dayOverrideActive}>
                      <option value="">Select Subject</option>
                      {subjectOptions.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  ) : <input className={styles.input} value={d.actualSubject} disabled />}
                  <select className={styles.input} value={d.sessionType} onChange={(e) => setPlanDrafts((p) => ({ ...p, [key]: { ...d, sessionType: e.target.value as SessionType } }))} disabled={dayOverrideActive}>{SESSION_TYPE_OPTIONS.map((t) => <option key={t} value={t}>{prettify(t)}</option>)}</select>
                  <select className={styles.input} value={d.status} onChange={(e) => setPlanDrafts((p) => ({ ...p, [key]: { ...d, status: e.target.value as AttendanceStatus } }))} disabled={dayOverrideActive}>{STATUS_OPTIONS.map((s) => <option key={s} value={s}>{prettify(s)}</option>)}</select>
                  <input className={styles.input} placeholder="Note" value={d.note} onChange={(e) => setPlanDrafts((p) => ({ ...p, [key]: { ...d, note: e.target.value } }))} disabled={dayOverrideActive} />
                  <button className={styles.primaryBtn} onClick={() => void markPlannedSession(session, key)} disabled={dayOverrideActive}>Mark</button>
                </div>
              )
            })}
          </div>
        </section>
      ) : null}

      {showTimetableEditor ? (
        <section className={styles.panelCard}>
          <div className={styles.sectionHead}><h3>Weekly Timetable Setup</h3><button className={styles.primaryBtn} onClick={() => void saveTimetable()} disabled={savingTimetable}>{savingTimetable ? "Saving..." : "Save Timetable"}</button></div>
          {DAY_KEYS.map((day) => (
            <div key={day} className={styles.dayCard}>
              <div className={styles.dayCardHead}><strong>{prettify(day)}</strong><button className={styles.secondaryBtn} onClick={() => addTimetableSession(day)}>Add Session</button></div>
              {(days[day] || []).map((session, idx) => (
                <div key={`${day}-${idx}`} className={styles.timetableRow}>
                  <input className={styles.input} placeholder="Subject" value={session.subject} onChange={(e) => updateTimetableSession(day, idx, "subject", e.target.value)} />
                  <input className={styles.input} type="time" value={session.start} onChange={(e) => updateTimetableSession(day, idx, "start", e.target.value)} />
                  <input className={styles.input} type="time" value={session.end} onChange={(e) => updateTimetableSession(day, idx, "end", e.target.value)} />
                  <input className={styles.input} placeholder="Note" value={session.note} onChange={(e) => updateTimetableSession(day, idx, "note", e.target.value)} />
                  <button className={styles.dangerBtn} onClick={() => removeTimetableSession(day, idx)}>Remove</button>
                </div>
              ))}
            </div>
          ))}
        </section>
      ) : null}

      <section className={styles.panelCard}>
        <h3>Attendance Calculator</h3>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th>Subject</th><th>Total</th><th>Present</th><th>%</th><th>Can Miss (75%)</th><th>Need for 75%</th><th>Can Miss (85%)</th><th>Need for 85%</th></tr></thead>
            <tbody>
              {calculatorRows.length === 0 ? <tr><td colSpan={8} className={styles.subtle}>No subject data yet.</td></tr> : calculatorRows.map((r) => (
                <tr key={r.subject}><td>{r.subject}</td><td>{r.total}</td><td>{r.present}</td><td>{r.percentage.toFixed(1)}%</td><td>{r.canMiss75}</td><td>{r.need75}</td><td>{r.canMiss85}</td><td>{r.need85}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.panelCard}>
        <h3>Subject Breakdown</h3>
        <div className={styles.subjectGrid}>
          {subjectBreakdown.length === 0 ? <p className={styles.subtle}>No subject data yet.</p> : subjectBreakdown.map((item) => (
            <article key={item.subject} className={`${styles.subjectCard} ${styles[`subject_${item.status}`]}`}>
              <div>
                <small>Course</small>
                <h4>{item.subject}</h4>
                <p>{item.present} of {item.total} sessions</p>
              </div>
              <div className={styles.subjectRight}>
                <strong>{item.percentage.toFixed(0)}%</strong>
                <span>{prettify(item.status)}</span>
                <button className={styles.primaryBtn} onClick={() => setShowAddSession(true)}>Mark</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.recentHistoryCard}>
        <div className={styles.sectionHead}><h3>Recent History</h3><button className={styles.linkAction} onClick={() => document.getElementById("attendance-history-table")?.scrollIntoView({ behavior: "smooth", block: "start" })}>View all history</button></div>
        <div className={styles.historyList}>
          {recentHistory.length === 0 ? <p className={styles.subtle}>No recent actions.</p> : recentHistory.map((row) => (
            <div key={row.id} className={styles.historyItem}>
              <span className={`${styles.historyDot} ${styles[`history_${normalizeStatus(row.status)}`]}`}></span>
              <div>
                <strong>{row.actualSubject || row.subject}</strong>
                <p>{formatHumanDate(row.date)} • {row.startTime}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.tableCard} id="attendance-history-table">
        <div className={styles.sectionHead}>
          <h3>Attendance History</h3>
          <div className={styles.tableActions}>
            <button className={styles.secondaryBtn} onClick={() => setStatusFilter((p) => (p === "all" ? "present" : p === "present" ? "absent" : p === "absent" ? "late" : p === "late" ? "cancelled" : "all"))}>Filter: {statusFilter}</button>
            <button className={styles.secondaryBtn} onClick={() => setSortMode((p) => (p === "latest" ? "oldest" : "latest"))}>Sort: {sortMode}</button>
            <button className={styles.primaryBtn} onClick={downloadReport}>Download Report</button>
          </div>
        </div>
        <div className={styles.searchRow}><input className={styles.input} placeholder="Search by date, subject, note" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th>Date</th><th>Original</th><th>Actual</th><th>Substituted</th><th>Session Type</th><th>Time</th><th>Status</th><th>Duration</th><th>Note</th><th>Action</th></tr></thead>
            <tbody>
              {filteredHistory.length === 0 ? <tr><td colSpan={10} className={styles.subtle}>No records found.</td></tr> : filteredHistory.map((row) => {
                const d = editDrafts[row.id] || { actualSubject: row.actualSubject || row.subject, originalSubject: row.originalSubject || "", isSubstituted: Boolean(row.isSubstituted), sessionType: normalizeSessionType(row.sessionType), startTime: row.startTime, endTime: row.endTime, status: normalizeStatus(row.status), note: row.note || "" }
                return (
                  <tr key={row.id}>
                    <td>{formatHumanDate(row.date)}</td>
                    <td><input className={styles.input} value={d.originalSubject} onChange={(e) => setEditDrafts((p) => ({ ...p, [row.id]: { ...d, originalSubject: e.target.value } }))} /></td>
                    <td><input className={styles.input} value={d.actualSubject} onChange={(e) => setEditDrafts((p) => ({ ...p, [row.id]: { ...d, actualSubject: e.target.value } }))} /></td>
                    <td><input type="checkbox" checked={d.isSubstituted} onChange={(e) => setEditDrafts((p) => ({ ...p, [row.id]: { ...d, isSubstituted: e.target.checked } }))} /></td>
                    <td><select className={styles.input} value={d.sessionType} onChange={(e) => setEditDrafts((p) => ({ ...p, [row.id]: { ...d, sessionType: e.target.value as SessionType } }))}>{SESSION_TYPE_OPTIONS.map((t) => <option key={t} value={t}>{prettify(t)}</option>)}</select></td>
                    <td><div className={styles.timePair}><input className={styles.input} type="time" value={d.startTime} onChange={(e) => setEditDrafts((p) => ({ ...p, [row.id]: { ...d, startTime: e.target.value } }))} /><input className={styles.input} type="time" value={d.endTime} onChange={(e) => setEditDrafts((p) => ({ ...p, [row.id]: { ...d, endTime: e.target.value } }))} /></div></td>
                    <td><select className={styles.input} value={d.status} onChange={(e) => setEditDrafts((p) => ({ ...p, [row.id]: { ...d, status: e.target.value as AttendanceStatus } }))}>{STATUS_OPTIONS.map((s) => <option key={s} value={s}>{prettify(s)}</option>)}</select></td>
                    <td>{formatDuration(d.startTime, d.endTime)}</td>
                    <td><input className={styles.input} value={d.note} onChange={(e) => setEditDrafts((p) => ({ ...p, [row.id]: { ...d, note: e.target.value } }))} /></td>
                    <td><button className={styles.secondaryBtn} onClick={() => void updateHistoryRecord(row.id)}>Edit</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
