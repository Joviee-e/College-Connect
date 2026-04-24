"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Users } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

import { API_BASE_URL } from "@/lib/api"
type Club = {
  id: string
  name: string
  description: string
  bannerUrl?: string
  logoUrl?: string
  memberCount: number
  category?: string
  members?: string[]
  isMember?: boolean
  headId?: string
  headName?: string
}

type TabMode = "all" | "joined"

export default function ClubsSection() {
  const router = useRouter()
  const API = API_BASE_URL

  const [clubs, setClubs] = useState<Club[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<TabMode>("all")
  const [busyClubId, setBusyClubId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string>("")

  const currentUserId = useMemo(() => {
    try {
      const raw = localStorage.getItem("user")
      if (!raw) return ""
      const user = JSON.parse(raw)
      return user?.uid || user?.id || ""
    } catch {
      return ""
    }
  }, [])

  const showFeedback = (message: string) => {
    setFeedback(message)
    setTimeout(() => setFeedback(""), 2200)
  }

  const fetchClubs = async () => {
    const token = localStorage.getItem("authToken")
    if (!token) {
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      const res = await fetch(`${API}/api/clubs`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error("Failed to load clubs")
      const data = await res.json()
      setClubs(data || [])
    } catch (error) {
      console.error("Failed to fetch clubs:", error)
      setClubs([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchClubs()
  }, [])

  const visibleClubs = useMemo(() => {
    if (tab === "joined") {
      return clubs.filter((club) => club.isMember || (club.members || []).includes(currentUserId))
    }
    return clubs
  }, [clubs, tab, currentUserId])

  const handleMembership = async (club: Club, action: "join" | "leave") => {
    if (!currentUserId) return
    if (busyClubId) return

    setBusyClubId(club.id)

    const wasMember = !!club.isMember || (club.members || []).includes(currentUserId)

    setClubs((prev) =>
      prev.map((c) => {
        if (c.id !== club.id) return c
        const nextMembers = new Set(c.members || [])
        if (action === "join") nextMembers.add(currentUserId)
        if (action === "leave") nextMembers.delete(currentUserId)
        return {
          ...c,
          isMember: action === "join",
          members: Array.from(nextMembers),
          memberCount: action === "join"
            ? (wasMember ? c.memberCount : c.memberCount + 1)
            : (wasMember ? Math.max(0, c.memberCount - 1) : c.memberCount),
        }
      })
    )

    try {
      const token = localStorage.getItem("authToken")
      if (!token) throw new Error("Missing auth token")

      const endpoint = action === "join" ? "join" : "leave"
      const res = await fetch(`${API}/api/clubs/${club.id}/${endpoint}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      })

      if (!res.ok) throw new Error(`Failed to ${action} club`)
      const updated = await res.json()

      setClubs((prev) =>
        prev.map((c) =>
          c.id === club.id
            ? {
                ...c,
                isMember: !!updated.isMember,
                memberCount: typeof updated.memberCount === "number" ? updated.memberCount : c.memberCount,
              }
            : c
        )
      )

      showFeedback(action === "join" ? `Joined ${club.name}` : `Left ${club.name}`)
    } catch (error) {
      console.error(error)
      // rollback by refetching latest from server
      fetchClubs()
      showFeedback(`Could not ${action} ${club.name}`)
    } finally {
      setBusyClubId(null)
    }
  }

  return (
    <div className="flex-1 flex flex-col bg-background relative">
      <div className="h-14 border-b border-border flex items-center px-6 bg-card">
        <h2 className="text-lg font-semibold text-foreground">College Clubs</h2>
      </div>

      <div className="px-6 pt-4">
        <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-card p-1">
          <Button
            size="sm"
            variant={tab === "all" ? "default" : "ghost"}
            onClick={() => setTab("all")}
          >
            All Clubs
          </Button>
          <Button
            size="sm"
            variant={tab === "joined" ? "default" : "ghost"}
            onClick={() => setTab("joined")}
          >
            Joined Clubs
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 pt-4">
        {loading ? (
          <div className="text-sm text-muted-foreground">Loading clubs...</div>
        ) : visibleClubs.length === 0 ? (
          <div className="text-sm text-muted-foreground">No clubs found.</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {visibleClubs.map((club) => {
              const isMember = !!club.isMember || (club.members || []).includes(currentUserId)
              const isBusy = busyClubId === club.id
              return (
                <Card
                  key={club.id}
                  onClick={() => router.push(`/clubs/${club.id}`)}
                  className="overflow-hidden bg-card border-border hover:border-primary/50 transition-colors cursor-pointer"
                >
                  <div className="h-32 relative overflow-hidden">
                    <img
                      src={club.bannerUrl || "/placeholder.svg"}
                      alt={club.name}
                      className="w-full h-full object-cover opacity-50"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-card/80 to-transparent" />
                  </div>

                  <div className="p-6">
                    <div className="flex items-start gap-4 mb-4">
                      <div className="w-16 h-16 rounded-xl bg-white flex items-center justify-center text-3xl flex-shrink-0 -mt-12 border-4 border-card shadow-lg">
                        <img
                          src={club.logoUrl || "/placeholder.svg"}
                          alt={club.name}
                          className="w-full h-full object-contain p-2"
                        />
                      </div>

                      <div className="flex-1 min-w-0 pt-2">
                        <h3 className="text-xl font-bold text-foreground mb-1">{club.name}</h3>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {club.memberCount} members
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                      {club.description}
                    </p>

                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-primary bg-primary/10 px-3 py-1 rounded-full">
                        {club.category || "Club"}
                      </span>

                      <Button
                        size="sm"
                        variant={isMember ? "outline" : "default"}
                        disabled={isBusy}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleMembership(club, isMember ? "leave" : "join")
                        }}
                      >
                        {isBusy ? "Please wait..." : isMember ? "Leave Club" : "Join Club"}
                      </Button>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {feedback ? (
        <div className="fixed bottom-6 right-6 z-50 rounded-md bg-card border border-border px-4 py-2 text-sm shadow-md">
          {feedback}
        </div>
      ) : null}
    </div>
  )
}
