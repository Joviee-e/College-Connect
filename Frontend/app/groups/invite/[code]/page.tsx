"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import { API_BASE_URL } from "@/lib/api"
export default function InvitePage() {
  const { code } = useParams() as { code?: string }
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [group, setGroup] = useState<any>(null)

  useEffect(() => {
    if (!code) return
    const fetchInfo = async () => {
      setLoading(true)
      try {
        const res = await fetch(`${API_BASE_URL}/api/groups/invite/${code}`)
        if (!res.ok) throw new Error("Not found")
        const data = await res.json()
        setGroup(data)
      } catch (err) {
        setGroup(null)
      } finally {
        setLoading(false)
      }
    }
    fetchInfo()
  }, [code])

  const handleJoin = async () => {
    const token = localStorage.getItem("authToken")
    if (!token) {
      router.push(`/login?next=/groups/invite/${code}`)
      return
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/groups/invite/${code}/join`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const err = await res.json()
        alert(err.message || err.error || "Failed to join")
        return
      }
      router.push("/groups")
    } catch (e) {
      alert("Failed to join group")
    }
  }

  if (loading) return <div className="p-6">Loading...</div>
  if (!group) return <div className="p-6">Invite not found</div>

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <Card className="p-6">
        <h2 className="text-lg font-semibold">Join Group</h2>
        <p className="text-sm text-muted-foreground mt-2">You're joining: <strong>{group.name}</strong></p>
        <p className="text-sm text-muted-foreground mt-2">{group.description}</p>

        <div className="mt-4 flex gap-2">
          <Button onClick={handleJoin}>Join Group</Button>
          <Button variant="ghost" onClick={() => router.push('/')}>Cancel</Button>
        </div>
      </Card>
    </div>
  )
}
