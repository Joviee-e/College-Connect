"use client"
// app/dms/[userId]/page.tsx


import { useParams } from "next/navigation"
import { useEffect, useState } from "react"
import DMChatWindow from "@/components/dm-chat-window"
import DirectMessages from "@/components/direct-messages"
import { Friend } from "@/lib/dummy-data"
import { useAuth } from "@/hooks/use-auth"
import { getPublicUserProfile } from "@/services/auth-api"

export default function DMUserPage() {
  const { userId } = useParams<{ userId: string }>()
  const { user, loading: authLoading } = useAuth()
  const [friend, setFriend] = useState<Friend | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [conversationId, setConversationId] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return

    const fetchFriend = async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await getPublicUserProfile(userId)
        if (!data) {
          setError("User not found")
          setLoading(false)
          return
        }

        setFriend({
          id: userId,
          name: data.name || "User",
          avatar: data.avatar || "",
          status: "offline",
          username: "",
        })
      } catch (err) {
        console.error("Failed to fetch user:", err)
        setError("Failed to load user")
      } finally {
        setLoading(false)
      }
    }

    fetchFriend()
  }, [userId])

  useEffect(() => {
    if (!user?.uid || !userId) return
    const participants = [user.uid, userId].sort()
    setConversationId(`${participants[0]}_${participants[1]}`)
  }, [user?.uid, userId])

  if (loading || authLoading) {
    return (
      <div className="h-full flex w-full overflow-hidden bg-background">
        <div className="hidden md:flex">
          <DirectMessages selectedConversationId={conversationId || undefined} />
        </div>
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          Loading...
        </div>
      </div>
    )
  }

  if (error || !friend || !conversationId) {
    return (
      <div className="h-full flex w-full overflow-hidden bg-background">
        <div className="hidden md:flex">
          <DirectMessages selectedConversationId={conversationId || undefined} />
        </div>
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          {error || "User not found"}
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex w-full overflow-hidden bg-background">
      <div className="hidden md:flex">
        <DirectMessages selectedConversationId={conversationId} />
      </div>
      <DMChatWindow friend={friend} conversationId={conversationId} />
    </div>
  )
}
