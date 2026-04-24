"use client"

import { useState, useEffect, useMemo } from "react"
import { Search, Loader2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { API_BASE_URL } from "@/lib/api"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import UserAvatar from "./user-avatar"
import { auth } from "@/services/firebase"

interface User {
    uid: string
    name: string
    email?: string
    avatar?: string
}

interface UserPickerDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    onSelectUser: (userId: string) => void
    excludeUserIds?: string[]
}

export default function UserPickerDialog({
    open,
    onOpenChange,
    onSelectUser,
    excludeUserIds = [],
}: UserPickerDialogProps) {
    const API_URL = API_BASE_URL
    const [searchQuery, setSearchQuery] = useState("")
    const [users, setUsers] = useState<User[]>([])
    const [loading, setLoading] = useState(false)

    // Fetch only accepted friends when dialog opens
    useEffect(() => {
        if (!open) return

        const fetchUsers = async () => {
            setLoading(true)
            try {
                const currentUser = auth.currentUser
                if (!currentUser) {
                    setUsers([])
                    return
                }

                const token = await currentUser.getIdToken()
                const res = await fetch(`${API_URL}/api/friends/list`, {
                    headers: { Authorization: `Bearer ${token}` },
                })
                if (!res.ok) throw new Error("Failed to fetch friends")
                const data = await res.json()
                const fetchedUsers: User[] = (data || []).map((u: any) => ({
                    uid: u.id || u.uid,
                    name: u.name || "Unknown",
                    email: u.email,
                    avatar: u.avatar,
                }))

                setUsers(fetchedUsers)
            } catch (error) {
                console.error("Error fetching friends:", error)
                setUsers([])
            } finally {
                setLoading(false)
            }
        }

        fetchUsers()
    }, [open, API_URL])

    // Filter users based on search query and exclusions
    const filteredUsers = useMemo(() => {
        return users
            .filter((user) => !excludeUserIds.includes(user.uid))
            .filter((user) => {
                if (!searchQuery.trim()) return true
                const query = searchQuery.toLowerCase()
                return (
                    user.name.toLowerCase().includes(query) ||
                    user.email?.toLowerCase().includes(query)
                )
            })
    }, [users, searchQuery, excludeUserIds])

    const handleSelectUser = (userId: string) => {
        console.log("👆 User clicked:", userId)
        onSelectUser(userId)
        console.log("👆 onSelectUser callback triggered")
        // Reset search when closing
        setSearchQuery("")
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Start a Conversation</DialogTitle>
                    <DialogDescription>
                        Search for a user by name to start messaging
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {/* Search Input */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                            placeholder="Search by name..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9"
                            autoFocus
                        />
                    </div>

                    {/* User List */}
                    <ScrollArea className="h-[400px] -mx-6 px-6">
                        {loading ? (
                            <div className="flex justify-center py-8">
                                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                            </div>
                        ) : filteredUsers.length === 0 ? (
                            <div className="text-center py-8">
                                <p className="text-sm text-muted-foreground">
                                    {searchQuery ? "No friends found" : "No friends available"}
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-1">
                                {filteredUsers.map((user) => (
                                    <button
                                        key={user.uid}
                                        onClick={() => handleSelectUser(user.uid)}
                                        className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors text-left"
                                    >
                                        <UserAvatar
                                            name={user.name}
                                            avatar={user.avatar}
                                            size="sm"
                                        />
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium text-foreground truncate">
                                                {user.name}
                                            </p>
                                            {user.email && (
                                                <p className="text-xs text-muted-foreground truncate">
                                                    {user.email}
                                                </p>
                                            )}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </ScrollArea>
                </div>
            </DialogContent>
        </Dialog>
    )
}
