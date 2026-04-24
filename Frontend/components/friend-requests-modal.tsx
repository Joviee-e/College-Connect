"use client"

import { useEffect, useState } from "react"
import { X, Check, Trash2, Heart } from "lucide-react"
import { Button } from "@/components/ui/button"
import { API_BASE_URL } from "@/lib/api"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import UserAvatar from "@/components/user-avatar"
import { useToast } from "@/hooks/use-toast"

type Request = {
  id: string
  type: "received" | "sent"
  sender?: { id: string; name: string; avatar: string }
  recipient?: { id: string; name: string; avatar: string }
  createdAt?: any
}

type Friend = {
  id: string
  name: string
  avatar: string
  status?: "online" | "offline" | "away"
}

type Props = {
  open: boolean
  onClose: () => void
  onRequestAccepted?: () => void
}

export default function FriendRequestsModal({ open, onClose, onRequestAccepted }: Props) {
  const [requests, setRequests] = useState<Request[]>([])
  const [friends, setFriends] = useState<Friend[]>([])
  const [loading, setLoading] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const { toast } = useToast()

  useEffect(() => {
    if (!open) return

    const fetchData = async () => {
      setLoading(true)
      const token = localStorage.getItem("authToken")

      if (!token) return

      try {
        // Fetch friend requests
        const reqRes = await fetch(`${API_BASE_URL}/api/friends/requests`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (reqRes.ok) {
          const data = await reqRes.json()
          const allRequests = [...data.received, ...data.sent]
          setRequests(allRequests)
        }

        // Fetch friends list
        const friendsRes = await fetch(`${API_BASE_URL}/api/friends/list`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (friendsRes.ok) {
          const friendsData = await friendsRes.json()
          setFriends(friendsData)
        }
      } catch (err) {
        console.error("Failed to fetch data:", err)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [open])

  const handleAccept = async (requestId: string) => {
    const token = localStorage.getItem("authToken")

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/friends/request/${requestId}/accept`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (res.ok) {
        setRequests(requests.filter((r) => r.id !== requestId))
        onRequestAccepted?.()
        toast({
          title: "Success",
          description: "Friend request accepted",
        })
      }
    } catch (err) {
      console.error("Failed to accept request:", err)
      toast({
        title: "Error",
        description: "Failed to accept request",
        variant: "destructive",
      })
    }
  }

  const handleReject = async (requestId: string) => {
    const token = localStorage.getItem("authToken")

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/friends/request/${requestId}/reject`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (res.ok) {
        setRequests(requests.filter((r) => r.id !== requestId))
        toast({
          title: "Success",
          description: "Friend request rejected",
        })
      }
    } catch (err) {
      console.error("Failed to reject request:", err)
      toast({
        title: "Error",
        description: "Failed to reject request",
        variant: "destructive",
      })
    }
  }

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

  const received = requests.filter((r) => r.type === "received")
  const sent = requests.filter((r) => r.type === "sent")

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Heart className="w-5 h-5 fill-red-500 text-red-500" />
            Friends
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="requests" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="requests">Requests</TabsTrigger>
            <TabsTrigger value="manage">Manage</TabsTrigger>
          </TabsList>

          {/* REQUESTS TAB */}
          <TabsContent value="requests" className="space-y-4">
            {loading ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                Loading...
              </p>
            ) : requests.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No pending requests
              </p>
            ) : (
              <div className="space-y-6 max-h-96 overflow-y-auto">
                {/* RECEIVED REQUESTS */}
                {received.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      Incoming Requests
                      <Badge variant="secondary" className="ml-auto">
                        {received.length}
                      </Badge>
                    </h3>
                    <div className="space-y-2">
                      {received.map((req) => (
                        <div
                          key={req.id}
                          className="flex items-center gap-3 p-3 rounded-lg border bg-card"
                        >
                          <UserAvatar
                            name={req.sender?.name || ""}
                            avatar={req.sender?.avatar}
                            size="sm"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium">{req.sender?.name}</p>
                          </div>
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleAccept(req.id)}
                              className="h-8 w-8 p-0"
                            >
                              <Check className="w-4 h-4 text-green-500" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleReject(req.id)}
                              className="h-8 w-8 p-0"
                            >
                              <X className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* SENT REQUESTS */}
                {sent.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      Outgoing Requests
                      <Badge variant="secondary" className="ml-auto">
                        {sent.length}
                      </Badge>
                    </h3>
                    <div className="space-y-2">
                      {sent.map((req) => (
                        <div
                          key={req.id}
                          className="flex items-center gap-3 p-3 rounded-lg border bg-card opacity-75"
                        >
                          <UserAvatar
                            name={req.recipient?.name || ""}
                            avatar={req.recipient?.avatar}
                            size="sm"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium">
                              {req.recipient?.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Pending...
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleReject(req.id)}
                            className="h-8 w-8 p-0"
                          >
                            <Trash2 className="w-4 h-4 text-muted-foreground" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* MANAGE FRIENDS TAB */}
          <TabsContent value="manage" className="space-y-4">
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
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
