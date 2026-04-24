"use client"

import { Plus, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import CreateGroupModal from "@/components/create-group-modal"
import GroupAvatar from "@/components/group-avatar"
import { useAuth } from "@/hooks/use-auth"

import { API_BASE_URL } from "@/lib/api"
type Group = {
  id: string
  name: string
  icon?: string
  memberCount: number
  unreadCount?: number
}

export default function GroupList() {
  const router = useRouter()
  const { user } = useAuth()
  const [groups, setGroups] = useState<Group[]>([])
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [unreadByGroup, setUnreadByGroup] = useState<Record<string, number>>({})

  const fetchGroups = () => {
    const token = localStorage.getItem("authToken")

    if (!token) {
      setLoading(false)
      return
    }

    fetch(`${API_BASE_URL}/api/groups/my`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => res.json())
      .then((data) => {
        setGroups(data || [])
        if (data?.length && !selectedGroup) {
          setSelectedGroup(data[0].id)
        }
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchGroups()
  }, [])

  useEffect(() => {
    setUnreadByGroup({})
  }, [user?.uid, groups.length])

  const handleGroupClick = (groupId: string) => {
    setSelectedGroup(groupId)
    setUnreadByGroup((prev) => ({ ...prev, [groupId]: 0 }))
    router.push(`/groups/${groupId}`)
  }

  return (
    <>
      <div className="w-[clamp(16rem,22vw,22rem)] min-w-[15rem] bg-card border-r border-border flex flex-col h-full overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="font-semibold text-card-foreground">Groups</h2>
          <Button
            size="icon"
            variant="ghost"
            className="w-8 h-8"
            onClick={() => setOpen(true)}
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
            Loading groups...
          </div>
        )}

        {/* Empty State */}
        {!loading && groups.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-4 gap-3">
            <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center">
              <Users className="w-5 h-5 text-muted-foreground" />
            </div>

            <p className="text-sm text-muted-foreground">
              You’re not part of any groups yet
            </p>

            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create Group
            </Button>

            <button
              onClick={() => router.push("/discover")}
              className="text-xs text-primary hover:underline"
            >
              Join existing groups
            </button>
          </div>
        )}

        {/* Groups List */}
        {!loading && groups.length > 0 && (
          <div className="flex-1 overflow-y-auto">
            {groups.map((group) => (
              <button
                key={group.id}
                onClick={() => handleGroupClick(group.id)}
                className={`w-full p-3 flex items-center gap-3 transition-colors hover:bg-accent ${selectedGroup === group.id ? "bg-accent" : ""
                  }`}
              >
                <GroupAvatar icon={group.icon} name={group.name} size="sm" rounded />

                <div className="flex-1 text-left min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="font-medium text-sm text-card-foreground break-words [overflow-wrap:anywhere] line-clamp-2">
                      {group.name}
                    </div>
                    {unreadByGroup[group.id] > 0 ? (
                      <Badge
                        variant="default"
                        className="bg-primary text-primary-foreground text-[10px] px-1.5 py-0.5 shrink-0"
                      >
                        {unreadByGroup[group.id] > 9 ? "9+" : unreadByGroup[group.id]}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {group.memberCount} members
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Create Group Modal */}
      <CreateGroupModal
        open={open}
        onClose={() => setOpen(false)}
        onCreated={() => {
          setOpen(false)
          fetchGroups()
        }}
      />
    </>
  )
}
