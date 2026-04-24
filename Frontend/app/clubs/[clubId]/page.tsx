"use client"

import { useEffect, useRef, useState } from "react"
import { useParams } from "next/navigation"
import { Users, Send, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import UserAvatar from "@/components/user-avatar"
import { useAuth } from "@/hooks/use-auth"

import { API_BASE_URL } from "@/lib/api"
type ClubMember = {
  id: string
  name: string
  avatar?: string
  role?: string
  isSystemUser?: boolean
}

type ClubDetails = {
  id: string
  name: string
  description: string
  bannerUrl?: string
  logoUrl?: string
  memberCount: number
  members: string[]
  memberDetails?: ClubMember[]
  headId?: string
  head?: ClubMember
  isMember: boolean
}

type ClubMessage = {
  id: string
  clubId: string
  senderId: string
  senderName: string
  senderPhoto?: string
  text: string
  timestamp?: string
  isSystemMessage?: boolean
}

type Tab = "chat" | "announcements" | "files"

const API = API_BASE_URL

export default function ClubDetailPage() {
  const { clubId } = useParams<{ clubId: string }>()
  const { user } = useAuth()

  const [club, setClub] = useState<ClubDetails | null>(null)
  const [messages, setMessages] = useState<ClubMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<Tab>("chat")
  const [messageText, setMessageText] = useState("")
  const [feedback, setFeedback] = useState("")
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const prevMessageCountRef = useRef(0)

  const showFeedback = (text: string) => {
    setFeedback(text)
    setTimeout(() => setFeedback(""), 2200)
  }

  const isMember = !!club?.isMember

  const scrollMessagesToBottom = () => {
    const container = messagesContainerRef.current
    if (!container) return
    container.scrollTop = container.scrollHeight
  }

  const fetchClub = async () => {
    if (!clubId) return
    const token = localStorage.getItem("authToken")
    if (!token) return

    const res = await fetch(`${API}/api/clubs/${clubId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) throw new Error("Failed to load club")
    const data = await res.json()
    setClub(data)
  }

  const fetchMessages = async () => {
    if (!clubId) return
    const token = localStorage.getItem("authToken")
    if (!token) return

    const res = await fetch(`${API}/api/clubs/${clubId}/messages`, {
      headers: { Authorization: `Bearer ${token}` },
    })

    if (res.status === 403) {
      setMessages([])
      return
    }

    if (!res.ok) throw new Error("Failed to load messages")
    const data = await res.json()
    setMessages(data.messages || [])
  }

  useEffect(() => {
    let mounted = true

    const load = async () => {
      try {
        setLoading(true)
        await fetchClub()
        await fetchMessages()
      } catch (error) {
        console.error(error)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    load()

    const interval = setInterval(() => {
      if (tab === "chat") {
        fetchClub().catch(() => {})
        fetchMessages().catch(() => {})
      }
    }, 3000)

    return () => {
      mounted = false
      clearInterval(interval)
    }
  }, [clubId, tab])

  useEffect(() => {
    if (tab !== "chat") return
    if (messages.length > prevMessageCountRef.current) {
      requestAnimationFrame(() => {
        scrollMessagesToBottom()
      })
    }
    prevMessageCountRef.current = messages.length
  }, [messages.length, tab])

  const handleMembership = async (action: "join" | "leave") => {
    if (!club || busy) return

    setBusy(true)
    try {
      const token = localStorage.getItem("authToken")
      if (!token) throw new Error("Missing auth token")

      const res = await fetch(`${API}/api/clubs/${club.id}/${action}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      })
      if (!res.ok) throw new Error(`Failed to ${action} club`)

      await fetchClub()
      await fetchMessages()
      showFeedback(action === "join" ? `Joined ${club.name}` : `Left ${club.name}`)
    } catch (error) {
      console.error(error)
      showFeedback(`Could not ${action} club`)
    } finally {
      setBusy(false)
    }
  }

  const handleSend = async () => {
    const text = messageText.trim()
    if (!text || !club || !isMember || busy) return

    setBusy(true)
    setMessageText("")

    try {
      const token = localStorage.getItem("authToken")
      if (!token) throw new Error("Missing auth token")

      const res = await fetch(`${API}/api/clubs/${club.id}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text }),
      })

      if (!res.ok) throw new Error("Failed to send message")

      await fetchMessages()
    } catch (error) {
      console.error(error)
      showFeedback("Could not send message")
      setMessageText(text)
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!club) {
    return <div className="p-6 text-sm text-muted-foreground">Club not found.</div>
  }

  return (
    <div className="h-full overflow-auto bg-background">
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        <Card className="overflow-hidden">
          <div className="h-48 w-full relative bg-muted">
            <img src={club.bannerUrl || "/placeholder.svg"} alt={club.name} className="w-full h-full object-cover" />
          </div>

          <div className="p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex gap-4 items-start">
              <div className="w-20 h-20 rounded-2xl bg-white border border-border shadow-sm -mt-12 md:-mt-16 overflow-hidden flex items-center justify-center">
                <img src={club.logoUrl || "/placeholder.svg"} alt={club.name} className="w-full h-full object-contain p-2" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">{club.name}</h1>
                <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                  <Users className="w-4 h-4" /> {club.memberCount} members
                </p>
                <p className="text-sm text-muted-foreground mt-1">Head: {club.head?.name || club.headId || "Club Head"}</p>
              </div>
            </div>

            <Button
              variant={isMember ? "outline" : "default"}
              onClick={() => handleMembership(isMember ? "leave" : "join")}
              disabled={busy}
            >
              {busy ? "Please wait..." : isMember ? "Leave Club" : "Join Club"}
            </Button>
          </div>

          <div className="px-6 pb-6">
            <p className="text-sm text-muted-foreground">{club.description}</p>
          </div>
        </Card>

        <Card className="p-4 h-[70vh] flex flex-col">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            {(["chat", "announcements", "files"] as Tab[]).map((t) => (
              <Button
                key={t}
                size="sm"
                variant={tab === t ? "default" : "ghost"}
                onClick={() => setTab(t)}
                className="capitalize"
              >
                {t}
              </Button>
            ))}
          </div>

          <div className="pt-4 flex-1 min-h-0 overflow-hidden">
            {tab === "chat" ? (
              <div className="h-full flex flex-col min-h-0">
                <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4 scroll-smooth">
                  {!isMember ? (
                    <div className="p-6 text-center text-sm text-muted-foreground">
                      Join club to participate in chat.
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="p-6 text-center text-sm text-muted-foreground">
                      No messages yet.
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isMe = msg.senderId === user?.uid
                      return (
                        <div key={msg.id} className={`flex gap-3 ${isMe ? "justify-end" : "justify-start"}`}>
                          {!isMe ? (
                            <UserAvatar name={msg.senderName || "User"} avatar={msg.senderPhoto} size="sm" />
                          ) : null}

                          <div className={`max-w-[70%] min-w-0 ${isMe ? "items-end" : "items-start"} flex flex-col`}>
                            <div className={`px-3 py-2 rounded-lg ${isMe ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                              <p
                                className="text-sm"
                                style={{ wordBreak: "break-word", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}
                              >
                                {msg.text}
                              </p>
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                              {!isMe ? <span>{msg.senderName}</span> : null}
                              <span>
                                {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                              </span>
                            </div>
                          </div>

                          {isMe ? (
                            <UserAvatar name={msg.senderName || "You"} avatar={msg.senderPhoto} size="sm" />
                          ) : null}
                        </div>
                      )
                    })
                  )}
                </div>

                <div className="mt-4 flex gap-2 border-t border-border pt-3 bg-card">
                  <Input
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder={isMember ? `Message ${club.name}` : "Join club to participate"}
                    disabled={!isMember || busy}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        handleSend()
                      }
                    }}
                  />
                  <Button onClick={handleSend} disabled={!isMember || busy || !messageText.trim()}>
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ) : tab === "announcements" ? (
              <div className="text-sm text-muted-foreground p-4">Announcements will be available here.</div>
            ) : (
              <div className="text-sm text-muted-foreground p-4">Files will be available here.</div>
            )}
          </div>
        </Card>
      </div>

      {feedback ? (
        <div className="fixed bottom-6 right-6 z-50 rounded-md bg-card border border-border px-4 py-2 text-sm shadow-md">
          {feedback}
        </div>
      ) : null}
    </div>
  )
}
