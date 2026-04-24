"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Users, ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

import { API_BASE_URL } from "@/lib/api"
export default function GroupDetailsPage() {
  const { groupId } = useParams()
  const router = useRouter()
  const [group, setGroup] = useState<any>(null)

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/public/groups/${groupId}`)
      .then(res => res.json())
      .then(data => setGroup(data))
  }, [groupId])

  if (!group) return <p className="p-8">Loading...</p>

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <Button variant="ghost" onClick={() => router.back()} className="mb-6">
        <ArrowLeft className="mr-2 w-4 h-4" /> Back
      </Button>

      <Card className="p-6 mb-8">
        <h1 className="text-3xl font-bold">{group.name}</h1>
        <p className="text-muted-foreground mt-2">{group.description}</p>
      </Card>

      <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
        <Users className="w-5 h-5" /> Members
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {group.members.map((member: any) => (
          <Card key={member.id} className="p-4 flex items-center justify-between">
            <div>
              <p className="font-medium">{member.name}</p>
              <span className="text-xs px-2 py-1 rounded-full bg-secondary">
                {member.role}
              </span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
