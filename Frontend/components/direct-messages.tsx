"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { Search, Plus, Loader2, Heart } from "lucide-react"

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import UserAvatar from "./user-avatar"
import FriendRequestsModal from "./friend-requests-modal"
import UserPickerDialog from "./user-picker-dialog"

import { useMultiplePresence } from "@/hooks/use-presence"
import { Conversation } from "@/services/firebase-messaging"
import { useAuth } from "@/hooks/use-auth"
import { useRouter } from "next/navigation"
import { getPublicUserProfile } from "@/services/auth-api"

import { API_BASE_URL } from "@/lib/api"
interface DirectMessagesProps {
  selectedConversationId?: string
  onSelectConversation?: (conversationId: string, friend: any) => void
}

export default function DirectMessages({
  selectedConversationId,
  onSelectConversation,
}: DirectMessagesProps) {
  const API_URL = API_BASE_URL
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [loading, setLoading] = useState(true)
  const [userMap, setUserMap] = useState<Record<string, any>>({})
  const [unreadMessageCounts, setUnreadMessageCounts] = useState<Record<string, number>>({})
  const [showUserPicker, setShowUserPicker] = useState(false)
  const [friendsModalOpen, setFriendsModalOpen] = useState(false)

  const pendingConversationIdRef = useRef<string | null>(null)

  const { user } = useAuth()
  const currentUserId = useMemo(() => {
    if (user?.uid) return user.uid
    if (typeof window === "undefined") return undefined
    const token = localStorage.getItem("authToken")
    if (!token) return undefined
    try {
      const payloadBase64 = token.split(".")[1]
      const payloadJson = atob(payloadBase64.replace(/-/g, "+").replace(/_/g, "/"))
      const payload = JSON.parse(payloadJson)
      return payload.user_id || payload.sub || payload.uid
    } catch {
      return undefined
    }
  }, [user?.uid])

  const buildConversationId = (currentUserId: string, otherUserId: string) => {
    return [currentUserId, otherUserId].sort().join("_")
  }

  const normalizeUserId = (value: string | undefined | null) => (value || "").trim()

  // Subscribe to conversations
  useEffect(() => {
    const hasStoredToken = typeof window !== "undefined" && !!localStorage.getItem("authToken")
    if (!user?.uid && !hasStoredToken) {
      setLoading(false)
      return
    }

    setLoading(true)

    let mounted = true
    const fetchConversations = async () => {
      try {
        const token = user
          ? await user.getIdToken()
          : (typeof window !== "undefined" ? localStorage.getItem("authToken") : null)
        if (!token) throw new Error("Missing auth token")

        const res = await fetch(`${API_URL}/api/messaging/conversations`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) throw new Error("Failed to fetch conversations")
        const data = await res.json()
        const normalized = (data || []).map((conv: any) => ({
          ...conv,
          otherParticipantId: normalizeUserId(
            conv?.otherParticipantId ||
            (Array.isArray(conv?.participants)
              ? conv.participants.find((p: string) => normalizeUserId(p) !== normalizeUserId(currentUserId || ""))
              : undefined)
          ),
        }))
        const seededMap: Record<string, any> = {}
        normalized.forEach((conv: any) => {
          const id = normalizeUserId(conv.otherParticipantId)
          if (!id) return
          if (conv.otherParticipantName || conv.otherParticipantAvatar) {
            seededMap[id] = {
              ...(seededMap[id] || {}),
              name: conv.otherParticipantName || seededMap[id]?.name,
              avatar: conv.otherParticipantAvatar || seededMap[id]?.avatar,
            }
          }
        })
        if (mounted) {
          setConversations(normalized)
          if (Object.keys(seededMap).length) {
            setUserMap((prev) => ({ ...prev, ...seededMap }))
          }
        }
      } catch (e) {
        if (mounted) setConversations([])
      } finally {
        if (mounted) setLoading(false)
      }
    }

    fetchConversations()
    const interval = setInterval(fetchConversations, 3000)
    return () => {
      mounted = false
      clearInterval(interval)
    }
  }, [user?.uid, currentUserId, API_URL])

  useEffect(() => {
    if (!currentUserId) {
      setUnreadMessageCounts({})
      return
    }
    const counts: Record<string, number> = {}
    for (const conv of conversations) {
      const latest = conv.lastMessageTime
      const lastRead = (conv as any)?.lastReadBy?.[currentUserId]
      if (!latest) continue
      const latestMs = Date.parse(String(latest))
      const lastReadMs = lastRead ? Date.parse(String(lastRead)) : 0
      if (Number.isNaN(latestMs)) continue
      if (selectedConversationId && conv.id === selectedConversationId) continue
      if (latestMs > (Number.isNaN(lastReadMs) ? 0 : lastReadMs)) {
        counts[conv.id] = 1
      }
    }
    setUnreadMessageCounts(counts)
  }, [currentUserId, selectedConversationId, conversations])

  useEffect(() => {
    if (!selectedConversationId) return
    setUnreadMessageCounts((prev) => ({ ...prev, [selectedConversationId]: 0 }))
  }, [selectedConversationId])

  // Other participant IDs
  const otherUserIds = useMemo(
    () =>
      conversations
        .map((c) => normalizeUserId(c.otherParticipantId))
        .filter(Boolean) as string[],
    [conversations]
  )

  // Presence
  const { presenceMap } = useMultiplePresence(otherUserIds)

  // Load user info
  useEffect(() => {
    if (otherUserIds.length === 0) return

    const load = async () => {
      const map: Record<string, any> = {}

      await Promise.all(
        otherUserIds.map(async (id) => {
          // 1. Fetch from backend API
          const d = await getPublicUserProfile(id)
          if (d) map[id] = d

          // 1b. Fallback to authenticated user endpoint if public profile failed
          if (!map[id]?.name) {
            try {
              const token = user
                ? await user.getIdToken()
                : (typeof window !== "undefined" ? localStorage.getItem("authToken") : null)
              if (token) {
                const res = await fetch(`${API_URL}/api/user/${id}`, {
                  headers: { Authorization: `Bearer ${token}` },
                })
                if (res.ok) {
                  const secured = await res.json()
                  map[id] = {
                    ...(map[id] || {}),
                    name: secured?.name || "User",
                    avatar: secured?.avatar || map[id]?.avatar,
                  }
                }
              }
            } catch {
              // ignore fallback failure
            }
          }

        })
      )

      setUserMap((prev) => ({ ...prev, ...map }))
    }

    load()
  }, [otherUserIds.join("|"), user?.uid, API_URL])
  // Filter conversations
  const filteredConversations = useMemo(() => {
    return conversations.filter((conv) => {
      const otherId = conv.otherParticipantId
      if (!otherId) return false

      const name = userMap[otherId]?.name || (conv as any).otherParticipantName || "User"
      const last = conv.lastMessage || ""

      const q = searchQuery.toLowerCase()
      return (
        name.toLowerCase().includes(q) ||
        last.toLowerCase().includes(q)
      )
    })
  }, [conversations, searchQuery, userMap])

  const handleSelectConversation = (conv: Conversation) => {
    if (!conv.otherParticipantId) return
    setUnreadMessageCounts((prev) => ({ ...prev, [conv.id]: 0 }))

    const friend = {
      id: conv.otherParticipantId,
      name: userMap[conv.otherParticipantId]?.name || (conv as any).otherParticipantName || "User",
      avatar: userMap[conv.otherParticipantId]?.avatar || (conv as any).otherParticipantAvatar,
    }

    onSelectConversation?.(conv.id, {
      ...friend,
    })

    router.push(`/dms/${conv.otherParticipantId}`)
  }

  const handleSelectUser = async (selectedUserId: string) => {
    if (!currentUserId) {
      setShowUserPicker(false)
      return
    }

    const conversationId = buildConversationId(currentUserId, selectedUserId)
    const cached = userMap[selectedUserId]
    let friend = {
      id: selectedUserId,
      name: cached?.name || "User",
      avatar: cached?.avatar,
    }

    if (!cached) {
      try {
        const data = await getPublicUserProfile(selectedUserId)
        if (data) {
          friend = {
            id: selectedUserId,
            name: data.name || "User",
            avatar: data.avatar || (data as any).photoURL,
          }
          setUserMap((prev) => ({ ...prev, [selectedUserId]: data }))
        }
      } catch (error) {
        console.error("Failed to fetch selected user info:", error)
      }
    }

    onSelectConversation?.(conversationId, friend)
    setShowUserPicker(false)
    router.push(`/dms/${selectedUserId}`)
  }

  return (
    <>
      <div className="w-full md:w-[clamp(16rem,22vw,22rem)] bg-card border-r border-border flex flex-col flex-shrink-0">
        {/* HEADER */}
        <div className="p-3 border-b border-border">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">Direct Messages</h2>

            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setFriendsModalOpen(true)}
              >
                <Heart className="w-4 h-4 fill-red-500 text-red-500" />
              </Button>

              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setShowUserPicker(true)}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-9 bg-background"
            />
          </div>
        </div>

        {/* LIST */}
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : filteredConversations.length === 0 ? (
              <p className="text-center text-xs text-muted-foreground py-8">
                No conversations yet
              </p>
            ) : (
              filteredConversations.map((conv) => {
                const otherId = conv.otherParticipantId!
                const info = userMap[otherId]
                const unread = unreadMessageCounts[conv.id] || 0
                const isOnline =
                  presenceMap[otherId]?.state === "online"

                return (
                  <button
                    key={conv.id}
                    onClick={() => handleSelectConversation(conv)}
                    className={`w-full flex items-center gap-3 p-2 rounded-lg ${selectedConversationId === conv.id
                        ? "bg-primary/10 text-primary"
                        : "hover:bg-muted"
                      }`}
                  >
                    <UserAvatar
                      name={info?.name || "User"}
                      avatar={info?.avatar}
                      size="sm"
                      showStatus
                      status={isOnline ? "online" : "offline"}
                    />

                    <div className="flex-1 text-left min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">
                          {info?.name || (conv as any).otherParticipantName || "User"}
                        </p>
                        {unread > 0 && (
                          <span className="bg-primary text-primary-foreground text-[10px] rounded-full px-1.5 py-0.5 shrink-0">
                            {unread}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground break-words [overflow-wrap:anywhere] line-clamp-2">
                        {conv.lastMessage || "No messages yet"}
                      </p>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </ScrollArea>
      </div>

      <FriendRequestsModal
        open={friendsModalOpen}
        onClose={() => setFriendsModalOpen(false)}
      />

      <UserPickerDialog
        open={showUserPicker}
        onOpenChange={setShowUserPicker}
        onSelectUser={handleSelectUser}
      />
    </>
  )
}
