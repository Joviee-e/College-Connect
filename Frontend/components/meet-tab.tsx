"use client"
// components/profile-menu.tsx


import { useState, useEffect } from "react"
import { Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import GroupVC from "./group-vc"
import { useAuthReady } from "@/lib/useAuthReady"
import { auth } from "@/lib/firebase"
import { API_BASE_URL } from "@/lib/api"
import { signalingService } from "@/lib/webrtc-signaling"

interface ActiveCall {
  type: "group"
  groupId: string
}

interface VCParticipant {
  id: string
  name: string
  avatar?: string
}

export default function MeetTab({ groupId }: { groupId: string }) {
  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null)
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; avatar?: string } | null>(null)
  const [participants, setParticipants] = useState<VCParticipant[]>([])
  const authReady = useAuthReady()

  // Get current user info
  useEffect(() => {
    if (!authReady || !auth.currentUser) return

    let cached: any = null
    try {
      const raw = localStorage.getItem("user")
      cached = raw ? JSON.parse(raw) : null
    } catch {
      cached = null
    }

    setCurrentUser({
      id: auth.currentUser.uid,
      name: cached?.name || auth.currentUser.displayName || "User",
      avatar: cached?.avatar || cached?.photoURL || auth.currentUser.photoURL || undefined,
    })
  }, [authReady])

  // Live participants preview via signaling watch channel.
  useEffect(() => {
    if (!authReady || !currentUser) return
    let active = true
    let unsubscribe: (() => void) | null = null

    const cache = new Map<string, VCParticipant>()
    cache.set(currentUser.id, { id: currentUser.id, name: currentUser.name, avatar: currentUser.avatar })

    const resolveParticipant = async (id: string): Promise<VCParticipant> => {
      if (cache.has(id)) return cache.get(id)!

      const token = localStorage.getItem("authToken")
      if (!token) {
        const fallback = { id, name: "Participant" }
        cache.set(id, fallback)
        return fallback
      }

      try {
        const res = await fetch(`${API_BASE_URL}/api/user/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) throw new Error("failed")
        const data = await res.json()
        const participant: VCParticipant = {
          id,
          name: data?.name || data?.username || "Participant",
          avatar: data?.avatar || undefined,
        }
        cache.set(id, participant)
        return participant
      } catch {
        const fallback = { id, name: "Participant" }
        cache.set(id, fallback)
        return fallback
      }
    }

    const hydrateParticipants = async (userIds: string[]) => {
      const uniqueIds = Array.from(new Set(userIds.filter(Boolean)))
      const resolved = await Promise.all(uniqueIds.map((id) => resolveParticipant(id)))
      if (active) setParticipants(resolved)
    }

    ;(async () => {
      unsubscribe = await signalingService.watchGroupParticipants(groupId, (userIds) => {
        void hydrateParticipants(userIds)
      })
    })()

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [authReady, currentUser, groupId])



  // Handle group call join
  const handleJoinGroupCall = (groupId: string, groupName: string) => {
    if (!currentUser) return
    setActiveCall({
      type: "group",
      groupId,
    })
  }



  // Handle call exit
  const handleCallExit = () => {
    setActiveCall(null)
  }

  if (!authReady || !currentUser) {
    return (
      <div className="flex-1 flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    )
  }

  // Render active group VC
  if (activeCall?.type === "group" && activeCall.groupId) {
    return (
      <GroupVC
        groupId={activeCall.groupId}
        userId={currentUser.id}
        userName={currentUser.name}
        userAvatar={currentUser.avatar}
        onExit={handleCallExit}
      />
    )
  }



  return (
    <div className="flex-1 overflow-y-auto p-6 bg-background">
      <div className="mb-6">
        <h2 className="text-2xl font-semibold text-foreground mb-2">Voice & Video</h2>
        <p className="text-sm text-muted-foreground">Start or join voice channels for real-time collaboration</p>
      </div>

      <div className="space-y-4 max-w-2xl">
        <Card className="p-6 bg-accent/50 border-accent">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
              <Users className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="font-semibold text-card-foreground">Active Study Session</h3>
                <Badge variant="secondary" className="text-xs">
                  Live VC
                </Badge>

              </div>
              <p className="text-sm text-muted-foreground mb-4">Programming Group - Join ongoing call</p>
              <div className="mb-4">
                {participants.length > 0 ? (
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <div className="flex items-center">
                        {participants.slice(0, 5).map((participant, index) => (
                          <img
                            key={participant.id}
                            src={participant.avatar || "/placeholder.svg"}
                            alt={participant.name}
                            title={participant.name}
                            className={`w-9 h-9 rounded-full border-2 border-background object-cover shadow-sm ${index > 0 ? "-ml-2" : ""}`}
                          />
                        ))}
                      </div>
                      {participants.length > 5 && (
                        <Badge variant="secondary" className="text-xs">
                          +{participants.length - 5} more
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {participants.length} {participants.length === 1 ? "person" : "people"} in call
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No one is in VC right now.</p>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="bg-primary hover:bg-primary/90"
                  onClick={() => handleJoinGroupCall(groupId, "Group Call")}
                >
                  Join Group Call
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
