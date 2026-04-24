"use client"

import { useState, useEffect, useRef } from "react"
import { Search, X } from "lucide-react"
import { groups, friends, type Group, type Friend } from "@/lib/dummy-data"
import UserAvatar from "./user-avatar"

interface UnifiedSearchProps {
  onSelectFriend?: (userId: string) => void
  onSelectGroup?: (groupId: string) => void
}

export default function UnifiedSearch({ onSelectFriend, onSelectGroup }: UnifiedSearchProps) {
  const [query, setQuery] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const [filteredFriends, setFilteredFriends] = useState<Friend[]>([])
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([])
  const searchRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (query.trim()) {
      const lowerQuery = query.toLowerCase()
      setFilteredFriends(
        friends.filter(
          (f) => f.name.toLowerCase().includes(lowerQuery) || f.username.toLowerCase().includes(lowerQuery),
        ),
      )
      setFilteredGroups(groups.filter((g) => g.name.toLowerCase().includes(lowerQuery)))
      setIsOpen(true)
    } else {
      setFilteredFriends([])
      setFilteredGroups([])
      setIsOpen(false)
    }
  }, [query])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const handleFriendClick = (friendId: string) => {
    onSelectFriend?.(friendId)
    setQuery("")
    setIsOpen(false)
  }

  const handleGroupClick = (groupId: string) => {
    onSelectGroup?.(groupId)
    setQuery("")
    setIsOpen(false)
  }

  const hasResults = filteredFriends.length > 0 || filteredGroups.length > 0

  return (
    <div ref={searchRef} className="relative w-full">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search friends and groups..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full h-9 pl-9 pr-9 bg-sidebar-accent rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary transition-all"
        />
        {query && (
          <button
            onClick={() => {
              setQuery("")
              setIsOpen(false)
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-sidebar rounded transition-colors"
          >
            <X className="w-3 h-3 text-muted-foreground" />
          </button>
        )}
      </div>

      {isOpen && query && (
        <div className="absolute top-full mt-2 w-full bg-card border border-border rounded-lg shadow-lg overflow-hidden z-50 max-h-96 overflow-y-auto">
          {!hasResults && <div className="p-4 text-center text-sm text-muted-foreground">No results found</div>}

          {filteredFriends.length > 0 && (
            <div className="border-b border-border">
              <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Friends
              </div>
              {filteredFriends.map((friend) => (
                <button
                  key={friend.id}
                  onClick={() => handleFriendClick(friend.id)}
                  className="w-full px-3 py-2 flex items-center gap-3 hover:bg-sidebar-accent transition-colors"
                >
                  <UserAvatar name={friend.name} avatar={friend.avatar} size="sm" showStatus status={friend.status} />
                  <div className="flex-1 text-left">
                    <div className="text-sm font-medium text-foreground">{friend.name}</div>
                    <div className="text-xs text-muted-foreground">@{friend.username}</div>
                  </div>
                  <div
                    className={`w-2 h-2 rounded-full ${
                      friend.status === "online"
                        ? "bg-green-500"
                        : friend.status === "away"
                          ? "bg-yellow-500"
                          : "bg-gray-500"
                    }`}
                  />
                </button>
              ))}
            </div>
          )}

          {filteredGroups.length > 0 && (
            <div>
              <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Groups
              </div>
              {filteredGroups.map((group) => (
                <button
                  key={group.id}
                  onClick={() => handleGroupClick(group.id)}
                  className="w-full px-3 py-2 flex items-center gap-3 hover:bg-sidebar-accent transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-lg">
                    {group.icon}
                  </div>
                  <div className="flex-1 text-left">
                    <div className="text-sm font-medium text-foreground">{group.name}</div>
                    <div className="text-xs text-muted-foreground">{group.memberCount} members</div>
                  </div>
                  {group.unreadCount && (
                    <div className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center font-medium">
                      {group.unreadCount}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
