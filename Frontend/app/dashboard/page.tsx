"use client"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, Users, Search, BookOpen } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import DashboardAttendanceOverview from "@/components/DashboardAttendanceOverview"
import GroupAvatar from "@/components/group-avatar"

import { API_BASE_URL } from "@/lib/api"
type Note = {
    id: string
    title?: string
    subject?: string
    fileName?: string
    uploaderName?: string
    uploaderAvatar?: string
    uploadedBy?: string
    createdAt?: { seconds?: number }
}

type Group = {
    id: string
    name: string
    icon?: string
    memberCount: number
}

export default function DashboardPage() {
    const router = useRouter()
        const API_URL = API_BASE_URL
        const [recentNotes, setRecentNotes] = useState<Note[]>([])
        const [groups, setGroups] = useState<Group[]>([])
        const [loadingNotes, setLoadingNotes] = useState(true)
        const [loadingGroups, setLoadingGroups] = useState(true)
        const [role, setRole] = useState<string>("student")

        useEffect(() => {
            const token = localStorage.getItem("authToken")
            const userRaw = localStorage.getItem("user")
            let uid: string | null = null
            try {
                const parsedUser = userRaw ? JSON.parse(userRaw) : null
                uid = parsedUser ? parsedUser.id || parsedUser.uid : null
                setRole(parsedUser?.role || "student")
            } catch (e) {
                uid = null
                setRole("student")
            }

            // fetch all resources and filter by current user
            const fetchNotes = async () => {
                setLoadingNotes(true)
                if (!token) {
                    setLoadingNotes(false)
                    return
                }

                try {
                    const res = await fetch(`${API_URL}/api/resources/`, {
                        headers: { Authorization: `Bearer ${token}` },
                    })
                    if (!res.ok) throw new Error("Failed to load resources")
                    const data = await res.json()
                    // show only notes uploaded by current user (if uid available), else show latest few
                    let filtered: Note[] = data || []
                    if (uid) filtered = filtered.filter((n: any) => n.uploadedBy === uid)
                    // sort by createdAt desc
                    filtered.sort((a: any, b: any) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
                    setRecentNotes(filtered.slice(0, 6))
                } catch (err) {
                    console.error(err)
                } finally {
                    setLoadingNotes(false)
                }
            }

            const fetchGroups = async () => {
                setLoadingGroups(true)
                if (!token) {
                    setLoadingGroups(false)
                    return
                }

                try {
                    const res = await fetch(`${API_URL}/api/groups/my`, {
                        headers: { Authorization: `Bearer ${token}` },
                    })
                    if (!res.ok) throw new Error("Failed to load groups")
                    const data = await res.json()
                    setGroups(data || [])
                } catch (err) {
                    console.error(err)
                } finally {
                    setLoadingGroups(false)
                }
            }

            fetchNotes()
            fetchGroups()
        }, [router])

    return (
        <div className="p-6 max-w-6xl mx-auto space-y-8">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
                    <p className="text-muted-foreground">Welcome back, check your updates</p>
                </div>
                <Button onClick={() => router.push("/notes")}>
                    <Plus className="w-4 h-4 mr-2" /> Create Note
                </Button>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-4 hover:shadow-md transition-shadow cursor-pointer border-border" onClick={() => router.push("/notes")}>
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg">
                            <BookOpen className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                            <h3 className="font-semibold">My Notes</h3>
                            <p className="text-xs text-muted-foreground">Access your study materials</p>
                        </div>
                    </div>
                </Card>

                <Card className="p-4 hover:shadow-md transition-shadow cursor-pointer border-border" onClick={() => router.push("/groups")}>
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-accent/10 rounded-lg">
                            <Users className="w-5 h-5 text-accent" />
                        </div>
                        <div>
                            <h3 className="font-semibold">Study Groups</h3>
                            <p className="text-xs text-muted-foreground">Collaborate with peers</p>
                        </div>
                    </div>
                </Card>

                <Card className="p-4 hover:shadow-md transition-shadow cursor-pointer border-border" onClick={() => router.push("/discover")}>
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-green-500/10 rounded-lg">
                            <Search className="w-5 h-5 text-green-500" />
                        </div>
                        <div>
                            <h3 className="font-semibold">Discover</h3>
                            <p className="text-xs text-muted-foreground">Find new clubs and resources</p>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Recent Activity Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recent Notes */}
                <div className="space-y-4">
                    <h2 className="text-xl font-semibold">Recent Notes</h2>
                        <Card className="p-4 border-dashed border-2 min-h-[220px] max-h-80 overflow-y-auto">
                                {loadingNotes ? (
                                    <div className="text-center py-8">Loading notes...</div>
                                ) : recentNotes.length === 0 ? (
                                    <div className="text-center py-8">
                                        <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mb-3 mx-auto">
                                            <BookOpen className="w-6 h-6 text-muted-foreground" />
                                        </div>
                                        <h3 className="font-medium">No recent notes</h3>
                                        <p className="text-sm text-muted-foreground mb-4">Start by creating your first note</p>
                                        <Button variant="outline" size="sm" onClick={() => router.push("/notes")}>
                                            Create Note
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {recentNotes.map((n) => (
                                            <div key={n.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-accent">
                                                <div className="w-12 h-12 rounded-lg bg-secondary flex items-center justify-center text-xl flex-shrink-0">
                                                    📄
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="font-medium text-sm truncate">{n.title || n.fileName || "Untitled"}</div>
                                                    <div className="text-xs text-muted-foreground">{n.uploaderName || "You"} • {n.subject || ""}</div>
                                                </div>
                                                <div className="text-xs text-muted-foreground">{n.createdAt?.seconds ? new Date(n.createdAt.seconds * 1000).toLocaleDateString() : ""}</div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                        </Card>
                </div>

                {/* Active Groups */}
                <div className="space-y-4">
                    <h2 className="text-xl font-semibold">Active Groups</h2>
                                        <Card className="p-4 border-dashed border-2 min-h-[220px] max-h-80 overflow-y-auto">
                                            {loadingGroups ? (
                                                <div className="text-center py-8">Loading groups...</div>
                                            ) : groups.length === 0 ? (
                                                <div className="text-center py-8">
                                                    <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mb-3 mx-auto">
                                                        <Users className="w-6 h-6 text-muted-foreground" />
                                                    </div>
                                                    <h3 className="font-medium">No active groups</h3>
                                                    <p className="text-sm text-muted-foreground mb-4">Join a group to start collaborating</p>
                                                    <Button variant="outline" size="sm" onClick={() => router.push("/groups")}>
                                                        Browse Groups
                                                    </Button>
                                                </div>
                                            ) : (
                                                <div className="space-y-2">
                                                    {groups.map((g) => (
                                                        <button key={g.id} onClick={() => router.push(`/groups/${g.id}`)} className="w-full p-2 flex items-center gap-3 rounded-lg hover:bg-accent">
                                                            <GroupAvatar icon={g.icon} name={g.name} size="sm" rounded />
                                                            <div className="flex-1 text-left min-w-0">
                                                                <div className="font-medium text-sm truncate">{g.name}</div>
                                                                <div className="text-xs text-muted-foreground">{g.memberCount} members</div>
                                                            </div>
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </Card>
                </div>
            </div>

            {role !== "teacher" && role !== "admin" ? <DashboardAttendanceOverview /> : null}
        </div>
    )
}
