"use client"
import { API_BASE_URL } from "@/lib/api"
//app/group/[id]/page.tsx


import { useState, useEffect } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import GroupList from "@/components/group-list"
import GroupChatWindow from "@/components/group-chat-window"
import FilesTab from "@/components/files-tab"
import MeetTab from "@/components/meet-tab"
import MembersPanel from "@/components/members-panel"
import { Settings, Pin, Inbox } from "lucide-react"
import GroupSettingsModal from "@/components/group-settings-modal"
import GroupRequests from "@/components/group-requests"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import GroupAvatar from "@/components/group-avatar"

type Tab = "chat" | "files" | "meet"

type Group = {
  id: string
  name: string
  description?: string
  groupId?: string
  icon?: string
  members?: { id: string; name: string; role: string; avatar?: string }[]
}

export default function GroupPage() {
  const { id } = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [activeTab, setActiveTab] = useState<Tab>("chat")
  const [group, setGroup] = useState<Group | null>(null)
  const [loading, setLoading] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [requestsOpen, setRequestsOpen] = useState(false)
  const [incomingCount, setIncomingCount] = useState(0)

  useEffect(() => {
    const tabFromUrl = searchParams.get("tab")
    if (tabFromUrl === "chat" || tabFromUrl === "files" || tabFromUrl === "meet") {
      setActiveTab(tabFromUrl)
    }
  }, [searchParams])

  useEffect(() => {
    const user = localStorage.getItem("user")
    if (!user) {
      router.push("/login")
      return
    }

    const token = localStorage.getItem("authToken")
    fetch(`${API_BASE_URL}/api/groups/${id}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error("Group not found")
        return res.json()
      })
      .then((data) => {
        setGroup(data)
      })
      .catch(() => setGroup(null))
      .finally(() => setLoading(false))
  }, [id, router])

  useEffect(() => {
    // fetch incoming requests count for this group (if admin)
    const token = localStorage.getItem("authToken")
    if (!token) return
    fetch(`${API_BASE_URL}/api/groups/requests`, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(data => {
        const received = data.received || []
        const countForThis = received.filter((r: any) => r.groupId === (typeof id === "string" ? id : id[0])).length
        setIncomingCount(countForThis)
      })
      .catch(() => setIncomingCount(0))
  }, [id, settingsOpen, requestsOpen])

  if (loading) {
    return <div className="p-6">Loading group...</div>
  }

  if (!group) {
    return <div className="p-6">Group not found</div>
  }

  return (
    <div className="h-screen flex bg-background overflow-hidden">
      {/* LEFT SIDEBAR */}
      <GroupList />

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {/* HEADER */}
        <div className="border-b border-border bg-card">
          <div className="h-14 flex items-center justify-between px-6">
            <div className="flex items-center gap-3">
              <GroupAvatar icon={group.icon} name={group.name} size="sm" rounded />
              <div>
                <h1 className="font-semibold text-card-foreground">
                  {group.name}
                </h1>
                <p className="text-xs text-muted-foreground">
                  {group.members?.length || 0} members
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon">
                <Pin className="w-4 h-4" />
              </Button>
              <div className="relative">
                <Button variant="ghost" size="icon" onClick={() => setRequestsOpen(true)}>
                  <Inbox className="w-4 h-4" />
                </Button>
                {incomingCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-destructive text-white rounded-full text-[10px] w-5 h-5 flex items-center justify-center">{incomingCount}</span>
                )}
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSettingsOpen(true)}>
                <Settings className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* TABS */}
          <div className="flex gap-6 px-6">
            {(["chat", "files", "meet"] as Tab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => {
                  setActiveTab(tab)
                  const groupId = typeof id === "string" ? id : id[0]
                  router.replace(`/groups/${groupId}?tab=${tab}`, { scroll: false })
                }}
                className={`text-sm font-medium capitalize transition-colors py-3 ${activeTab === tab
                  ? "text-primary border-b-2 border-primary"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* BODY */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {activeTab === "chat" && (
            <GroupChatWindow groupId={typeof id === "string" ? id : id[0]} />
          )}
          {activeTab === "files" && <FilesTab groupId={typeof id === "string" ? id : id[0]} />}
          {activeTab === "meet" && (
            <MeetTab groupId={typeof id === "string" ? id : id[0]} />
          )}

          <MembersPanel members={group.members ?? []} />
        </div>
        <GroupSettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          groupId={typeof id === "string" ? id : id[0]}
          onUpdated={() => {
            const token = localStorage.getItem("authToken")
            const groupId = typeof id === "string" ? id : id[0]
            fetch(`${API_BASE_URL}/api/groups/${groupId}`, {
              headers: token ? { Authorization: `Bearer ${token}` } : {},
            })
              .then((res) => res.json())
              .then((data) => setGroup(data))
              .catch(() => { })
          }}
        />
        <GroupRequests open={requestsOpen} onOpenChange={setRequestsOpen} />
      </div>
    </div>
  )
}
