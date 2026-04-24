"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Users, User, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

import { API_BASE_URL } from "@/lib/api"
/* ---------------- TYPES ---------------- */

type PublicGroup = {
  id: string
  name: string
  description?: string
  memberCount: number
  department?: string
  isPrivate?: boolean
  visibility?: "public" | "private"
}

type PublicUser = {
  id: string
  name: string
  role?: string
  department?: string
  avatar?: string
}

/* ---------------- PAGE ---------------- */

export default function DiscoverPage() {
  const router = useRouter()

  const [activeTab, setActiveTab] = useState<"groups" | "people">("groups")
  const [search, setSearch] = useState("")
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [sentRequests, setSentRequests] = useState<Set<string>>(new Set())
  const [pendingGroupRequests, setPendingGroupRequests] = useState<Set<string>>(new Set())
  const [userGroups, setUserGroups] = useState<Set<string>>(new Set())

  const [groups, setGroups] = useState<PublicGroup[]>([])
  const [users, setUsers] = useState<PublicUser[]>([])
  const [friends, setFriends] = useState<PublicUser[]>([])

  const [loadingGroups, setLoadingGroups] = useState(true)
  const [loadingUsers, setLoadingUsers] = useState(true)

  /* ---------------- GET CURRENT USER ID & LOAD SENT REQUESTS & FRIENDS LIST ---------------- */
  useEffect(() => {
    const userRaw = localStorage.getItem("user")
    try {
      if (userRaw) {
        const user = JSON.parse(userRaw)
        setCurrentUserId(user.id || user.uid || null)
      }
    } catch (e) {
      setCurrentUserId(null)
    }

    const token = localStorage.getItem("authToken")
    if (!token) return

    // Fetch friends list
    fetch(`${API_BASE_URL}/api/friends/list`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(data => {
        setFriends(data || [])
      })
      .catch(() => setFriends([]))

    // Fetch sent friend requests
    fetch(`${API_BASE_URL}/api/friends/requests`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(data => {
        // Collect all sent request recipient IDs
        const sentIds = (data.sent || []).map((req: any) => req.recipient.id)
        setSentRequests(new Set(sentIds))
      })
      .catch(() => setSentRequests(new Set()))

      // Fetch user's groups
      fetch(`${API_BASE_URL}/api/groups`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(res => res.ok ? res.json() : Promise.reject())
        .then(data => {
          const groupIds = (data || []).map((g: any) => g.id)
          setUserGroups(new Set(groupIds))
        })
        .catch(() => setUserGroups(new Set()))

      // Fetch pending group join requests (sent by me)
      fetch(`${API_BASE_URL}/api/groups/requests`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(res => res.ok ? res.json() : Promise.reject())
        .then(data => {
          const pendingIds = (data?.sent || []).map((req: any) => req.groupId)
          setPendingGroupRequests(new Set(pendingIds))
        })
        .catch(() => setPendingGroupRequests(new Set()))
  }, [])

  /* ---------------- FETCH GROUPS ---------------- */

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/public/groups`)
      .then((res) => res.json())
      .then((data) => setGroups(data || []))
      .finally(() => setLoadingGroups(false))
  }, [])

  /* ---------------- FETCH USERS ---------------- */
  /* NOTE: backend endpoint expected: GET /api/public/users */

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/public/users`)
      .then((res) => res.json())
      .then((data) => setUsers(data || []))
      .finally(() => setLoadingUsers(false))
  }, [])

  /* ---------------- SEARCH FILTER ---------------- */

  const filteredGroups = useMemo(() => {
    return groups
      .filter((g) => !userGroups.has(g.id)) // Hide groups user is already in
      .filter((g) =>
        g.name.toLowerCase().includes(search.toLowerCase())
      )
  }, [groups, search, userGroups])

  const filteredUsers = useMemo(() => {
    // Remove current user and friends
    const friendIds = new Set(friends.map(f => f.id))
    return users
      .filter((u) => u.id !== currentUserId)
      .filter((u) => !friendIds.has(u.id))
      .filter((u) => u.name.toLowerCase().includes(search.toLowerCase()))
  }, [users, search, currentUserId, friends])

  /* ---------------- JOIN GROUP ---------------- */
  const handleGroupAction = async (group: PublicGroup) => {
    const token = localStorage.getItem("authToken")

    if (!token) {
      alert("Please login first")
      router.push("/login")
      return
    }

    // If private group, send a join request
    if (group.isPrivate || group.visibility === "private") {
      const res = await fetch(`${API_BASE_URL}/api/groups/request-join`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ groupId: group.id }),
      })

      if (!res.ok) {
        const err = await res.json()
        alert(err.message || "Failed to send join request")
        return
      }

      setPendingGroupRequests(prev => new Set(prev).add(group.id))
      alert("Join request sent to group admin!")
      return
    }

    // If public group, directly join
    const res = await fetch(`${API_BASE_URL}/api/groups/join`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ groupId: group.id }),
    })

    if (!res.ok) {
      const err = await res.json()
      alert(err.message || "Failed to join group")
      return
    }

    setUserGroups(prev => new Set(prev).add(group.id))
    router.push("/groups")
  }
  const sendFriendRequest = async (userId: string) => {
  const token = localStorage.getItem("authToken")

  if (!token) {
    alert("Please login first")
    router.push("/login")
    return
  }

  const res = await fetch(`${API_BASE_URL}/api/friends/request`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ userId }),
  })

  if (!res.ok) {
    alert("Failed to send friend request")
    return
  }

  // Update UI immediately
  setSentRequests(prev => new Set(prev).add(userId))
  alert("Friend request sent")
}


  /* ---------------- UI ---------------- */

  return (
    <div className="p-6">
      {/* HEADER */}
      <h1 className="text-2xl font-semibold mb-1">Discover</h1>
      <p className="text-sm text-muted-foreground mb-4">
        Find public groups and people across your college
      </p>

      {/* SEARCH */}
      <div className="relative mb-6 max-w-md">
        <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder={`Search ${activeTab === "groups" ? "groups" : "people"}...`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* TABS */}
      <div className="flex gap-2 mb-6">
        <Button
          variant={activeTab === "groups" ? "default" : "outline"}
          onClick={() => setActiveTab("groups")}
        >
          Groups
        </Button>
        <Button
          variant={activeTab === "people" ? "default" : "outline"}
          onClick={() => setActiveTab("people")}
        >
          People
        </Button>
      </div>

      {/* ---------------- GROUPS TAB ---------------- */}
      {activeTab === "groups" && (
        <>
          {loadingGroups && (
            <p className="text-sm text-muted-foreground">Loading groups...</p>
          )}

          {!loadingGroups && filteredGroups.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Users className="w-8 h-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No public groups found
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGroups.map((group) => (
              <Card
                key={group.id}
                className="p-4 bg-card border-border hover:shadow-md transition"
              >
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center">
                    Group
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-sm truncate">
                      {group.name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {group.memberCount} members
                                      {(group.isPrivate || group.visibility === "private") && (
                                        <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">
                                          Private
                                        </span>
                                      )}
                    </p>
                  </div>
                </div>

                {group.description && (
                  <p className="text-xs text-muted-foreground mb-4 line-clamp-2">
                    {group.description}
                  </p>
                )}

                <Button
                  size="sm"
                  className="w-full"
                  onClick={() => handleGroupAction(group)}
                  disabled={pendingGroupRequests.has(group.id)}
                >
                  {pendingGroupRequests.has(group.id)
                    ? "Request Pending"
                    : (group.isPrivate || group.visibility === "private")
                    ? "Request to Join"
                    : "Join Group"}
                </Button>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* ---------------- PEOPLE TAB ---------------- */}
      {activeTab === "people" && (
        <>
          {loadingUsers && (
            <p className="text-sm text-muted-foreground">Loading people...</p>
          )}

          {!loadingUsers && filteredUsers.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <User className="w-8 h-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No users found
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredUsers.map((user) => (
  <Card
    key={user.id}
    className="p-4 bg-card border-border hover:shadow-md transition"
  >
    <div className="flex items-center gap-3 mb-4">
      <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
        User
      </div>
      <div className="flex-1">
        <p className="font-medium text-sm">{user.name}</p>
        <p className="text-xs text-muted-foreground">
          {user.role || "Student"}
        </p>
      </div>
    </div>

    {/* ACTIONS */}
    <div className="flex gap-2">
      <Button
        size="sm"
        variant="outline"
        className="flex-1"
        disabled={sentRequests.has(user.id)}
        onClick={() => sendFriendRequest(user.id)}
      >
        {sentRequests.has(user.id) ? "Request Sent" : "Add Friend"}
      </Button>

      <Button
        size="sm"
        className="flex-1"
        onClick={() => router.push(`/dms/${user.id}`)}
      >
        Message
      </Button>
    </div>
  </Card>
))}

          </div>
        </>
      )}
    </div>
  )
}
