"use client"

import { MessageCircle, Plus, Heart } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import FriendRequestsModal from "@/components/friend-requests-modal"
import UserAvatar from "@/components/user-avatar"

import { API_BASE_URL } from "@/lib/api"
type Friend = {
  id: string
  name: string
  avatar: string
  status: "online" | "offline" | "away"
}

export default function DMSidebar() {
  const router = useRouter()
  const [modalOpen, setModalOpen] = useState(false)
  const [requestCount, setRequestCount] = useState(0)
  const [friends, setFriends] = useState<Friend[]>([])
  const [loadingFriends, setLoadingFriends] = useState(true)
  const [search, setSearch] = useState("")

  const fetchFriends = async () => {
    const token = localStorage.getItem("authToken")
    if (!token) return

    try {
      const res = await fetch(`${API_BASE_URL}/api/friends/list`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.ok) {
        const data = await res.json()
        setFriends(data || [])
      }
    } catch (err) {
      console.error("Failed to fetch friends:", err)
    } finally {
      setLoadingFriends(false)
    }
  }

  const fetchRequestCount = async () => {
    const token = localStorage.getItem("authToken")
    if (!token) return

    try {
      const res = await fetch(`${API_BASE_URL}/api/friends/requests`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.ok) {
        const data = await res.json()
        setRequestCount(data.total || 0)
      }
    } catch (err) {
      console.error("Failed to fetch request count:", err)
    }
  }

  useEffect(() => {
    fetchFriends()
    fetchRequestCount()

    // Refresh every 30 seconds
    const interval = setInterval(() => {
      fetchRequestCount()
    }, 30000)

    return () => clearInterval(interval)
  }, [])

  const handleRequestAccepted = () => {
    fetchFriends()
    fetchRequestCount()
  }

  const filteredFriends = friends.filter((f) =>
    f.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="w-72 border-r border-border bg-card flex flex-col">
      {/* Header */}
      <div className="h-14 px-4 border-b border-border flex items-center justify-between">
        <h2 className="font-semibold text-sm">Direct Messages</h2>
        <div className="flex gap-1">
          <div className="relative">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setModalOpen(true)}
            >
              <Heart className="w-4 h-4" />
            </Button>
            {requestCount > 0 && (
              <Badge
                variant="destructive"
                className="absolute -top-1 -right-1 w-5 h-5 flex items-center justify-center p-0 text-xs"
              >
                {requestCount}
              </Badge>
            )}
          </div>
          <Button size="icon" variant="ghost">
            <Plus className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="p-3">
        <Input
          placeholder="Search friends..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* FRIENDS LIST OR EMPTY STATE */}
      {loadingFriends ? (
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          Loading...
        </div>
      ) : filteredFriends.length > 0 ? (
        <div className="flex-1 overflow-y-auto">
          {filteredFriends.map((friend) => (
            <button
              key={friend.id}
              onClick={() => router.push(`/dms/${friend.id}`)}
              className="w-full p-3 flex items-center gap-3 border-b border-border/50 text-left rounded-none transition-all duration-150 hover:bg-accent/70 hover:text-foreground"
            >
              <UserAvatar
                name={friend.name}
                avatar={friend.avatar || undefined}
                size="sm"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{friend.name}</p>
                <p className="text-xs text-muted-foreground">{friend.status}</p>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-4 gap-2">
          <MessageCircle className="w-8 h-8 text-muted-foreground" />
          <p className="text-sm font-medium">No friends yet</p>
          <p className="text-xs text-muted-foreground">
            Explore the community and start a conversation
          </p>

          <Button
            size="sm"
            className="mt-3"
            onClick={() => router.push("/discover")}
          >
            Discover People
          </Button>
        </div>
      )}

      {/* Friend Requests Modal */}
      <FriendRequestsModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onRequestAccepted={handleRequestAccepted}
      />
    </div>
  )
}
