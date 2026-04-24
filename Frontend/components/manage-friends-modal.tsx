"use client"

import { useEffect, useState } from "react"
import { X, Trash2, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { API_BASE_URL } from "@/lib/api"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import UserAvatar from "@/components/user-avatar"
import { useToast } from "@/hooks/use-toast"

type Friend = {
  id: string
  name: string
  avatar: string
  status?: "online" | "offline" | "away"
}

type Props = {
  open: boolean
  onClose: () => void
  onFriendRemoved?: () => void
}

export default function ManageFriendsModal({ open, onClose, onFriendRemoved }: Props) {
  const [friends, setFriends] = useState<Friend[]>([])
  const [loading, setLoading] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const { toast } = useToast()

  useEffect(() => {
    if (!open) return

    const fetchFriends = async () => {
      setLoading(true)
      const token = localStorage.getItem("authToken")

      if (!token) return

      try {
        const res = await fetch(`${API_BASE_URL}/api/friends/list`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (res.ok) {
          const data = await res.json()
          setFriends(data)
        }
      } catch (err) {
        console.error("Failed to fetch friends:", err)
        toast({
          title: "Error",
          description: "Failed to load friends list",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    fetchFriends()
  }, [open, toast])

  const handleRemoveFriend = async (friendId: string) => {
    const token = localStorage.getItem("authToken")
    setRemovingId(friendId)

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/friends/remove/${friendId}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (res.ok) {
        setFriends(friends.filter((f) => f.id !== friendId))
        toast({
          title: "Success",
          description: "Friend removed successfully",
        })
        onFriendRemoved?.()
      } else {
        const error = await res.json()
        toast({
          title: "Error",
          description: error.error || "Failed to remove friend",
          variant: "destructive",
        })
      }
    } catch (err) {
      console.error("Failed to remove friend:", err)
      toast({
        title: "Error",
        description: "Failed to remove friend",
        variant: "destructive",
      })
    } finally {
      setRemovingId(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Manage Friends
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="text-muted-foreground">Loading friends...</div>
            </div>
          ) : friends.length === 0 ? (
            <div className="flex justify-center py-8">
              <div className="text-muted-foreground">No friends yet</div>
            </div>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {friends.map((friend) => (
                <div
                  key={friend.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      name={friend.name}
                      avatar={friend.avatar}
                      size="sm"
                      showStatus
                      status={friend.status || "offline"}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{friend.name}</p>
                      <p className="text-xs text-muted-foreground capitalize">{friend.status || "offline"}</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => handleRemoveFriend(friend.id)}
                    disabled={removingId === friend.id}
                  >
                    {removingId === friend.id ? (
                      <span className="text-xs">Removing...</span>
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
