"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import styles from "./DashboardAttendanceOverview.module.css"
import { useAuth } from "@/hooks/use-auth"

import { API_BASE_URL } from "@/lib/api"
type DayStatus = "present" | "absent" | "no_data"

type AttendanceDayRecord = {
  date: string
  status: DayStatus
  presentSessions?: number
  absentSessions?: number
  otherSessions?: number
}

type AttendanceSummaryResponse = {
  userId: string
  totalPresent: number
  totalDays: number
  percentage: number
  todayStatus: DayStatus
  records: AttendanceDayRecord[]
}

type HeatmapDay = {
  dateKey: string
  status: DayStatus
  presentSessions: number
  isToday: boolean
  inRange: boolean
}

const API_BASE = `${API_BASE_URL}/api`

const formatDate = (value: Date): string => {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, "0")
  const day = String(value.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

const humanDate = (value: string): string =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  })

const titleCaseStatus = (status: DayStatus): string => {
  if (status === "no_data") return "No Data"
  return status.charAt(0).toUpperCase() + status.slice(1)
}

const buildHeatmapMatrix = (records: AttendanceDayRecord[]): HeatmapDay[][] => {
  const today = new Date()
  const todayKey = formatDate(today)

  const start = new Date(today)
  start.setDate(today.getDate() - 364)

  const rangeStart = new Date(start)
  const gridStart = new Date(start)
  const dayOfWeek = gridStart.getDay()
  gridStart.setDate(gridStart.getDate() - dayOfWeek)

  const recordMap = new Map(records.map((item) => [item.date, item]))

  const flatDays: HeatmapDay[] = []
  const cursor = new Date(gridStart)
  while (cursor <= today) {
    const key = formatDate(cursor)
    const source = recordMap.get(key)
    flatDays.push({
      dateKey: key,
      status: source?.status ?? "no_data",
      presentSessions: source?.presentSessions ?? 0,
      isToday: key === todayKey,
      inRange: cursor >= rangeStart,
    })
    cursor.setDate(cursor.getDate() + 1)
  }

  const weeks: HeatmapDay[][] = []
  for (let i = 0; i < flatDays.length; i += 7) {
    weeks.push(flatDays.slice(i, i + 7))
  }
  return weeks
}

const cellClassForDay = (day: HeatmapDay): string => {
  if (!day.inRange) return styles.cellOutOfRange
  if (day.status === "absent") return styles.cellAbsent
  if (day.status === "present") {
    if (day.presentSessions >= 3) return styles.cellPresentStrong
    if (day.presentSessions >= 2) return styles.cellPresentMid
    return styles.cellPresentLight
  }
  return styles.cellNoData
}

export default function DashboardAttendanceOverview() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [summary, setSummary] = useState<AttendanceSummaryResponse | null>(null)
  const [selectedDate, setSelectedDate] = useState<string>(formatDate(new Date()))

  useEffect(() => {
    if (authLoading) return
    if (!user?.uid) {
      setLoading(false)
      return
    }

    const fetchSummary = async () => {
      setLoading(true)
      setError("")
      try {
        const res = await fetch(`${API_BASE}/attendance/summary/${user.uid}`)
        if (!res.ok) throw new Error("Failed to fetch attendance summary")
        const data = (await res.json()) as AttendanceSummaryResponse
        setSummary(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch attendance summary")
      } finally {
        setLoading(false)
      }
    }

    void fetchSummary()
  }, [authLoading, user?.uid])

  const weeks = useMemo(() => buildHeatmapMatrix(summary?.records ?? []), [summary?.records])

  const selectedStatus = useMemo(() => {
    const source = summary?.records?.find((item) => item.date === selectedDate)
    return source?.status ?? "no_data"
  }, [summary?.records, selectedDate])

  return (
    <section className={styles.card}>
      <div className={styles.headerRow}>
        <h2 className={styles.title}>Attendance Overview</h2>
        <button className={styles.linkBtn} onClick={() => router.push("/attendance")}>
          View detailed attendance &rarr;
        </button>
      </div>

      {loading ? <p className={styles.message}>Loading attendance overview...</p> : null}
      {error ? <p className={`${styles.message} ${styles.error}`}>{error}</p> : null}

      {!loading && !error ? (
        <>
          <div className={styles.metrics}>
            <div className={styles.metricBox}>
              <p className={styles.metricValue}>{summary?.totalPresent ?? 0} days present</p>
            </div>
            <div className={styles.metricBox}>
              <p className={styles.metricLabel}>Attendance Percentage</p>
              <p className={styles.metricValue}>{(summary?.percentage ?? 0).toFixed(1)}% Attendance</p>
            </div>
            <div className={styles.metricBox}>
              <p className={styles.metricLabel}>Selected Date</p>
              <p className={styles.metricValue}>
                {humanDate(selectedDate)}: {titleCaseStatus(selectedStatus)}
              </p>
            </div>
          </div>

          <div className={styles.gridScroll} onClick={() => router.push("/attendance")}> 
            {weeks.length === 0 ? (
              <div className={styles.emptyState}>No attendance data yet.</div>
            ) : (
              <div className={styles.gridWrap}>
                {weeks.map((week, weekIndex) => (
                  <div key={`week-${weekIndex}`} className={styles.weekColumn}>
                    {week.map((day) => (
                      <button
                        key={day.dateKey}
                        className={`${styles.cell} ${cellClassForDay(day)} ${day.isToday ? styles.cellToday : ""}`}
                        title={`${humanDate(day.dateKey)} - ${titleCaseStatus(day.status)}`}
                        onMouseEnter={() => setSelectedDate(day.dateKey)}
                        onFocus={() => setSelectedDate(day.dateKey)}
                        onClick={(event) => {
                          event.stopPropagation()
                          router.push("/attendance")
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </section>
  )
}
