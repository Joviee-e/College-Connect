"use client"
//components/explore-section.tsx


import { useState } from "react"
import { Search, UserPlus, Users, Check } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import UserAvatar from "./user-avatar"
import { friends, groups } from "@/lib/dummy-data"

export default function ExploreSection() {
  const [searchQuery, setSearchQuery] = useState("")
  const [joinedGroups, setJoinedGroups] = useState<string[]>([])
  const [addedFriends, setAddedFriends] = useState<string[]>([])

  // Filter friends and groups based on search
  const filteredFriends = friends.filter(
    (friend) =>
      friend.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      friend.username.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const filteredGroups = groups.filter((group) => group.name.toLowerCase().includes(searchQuery.toLowerCase()))

  const handleJoinGroup = (id: string) => {
    setJoinedGroups([...joinedGroups, id])
  }

  const handleAddFriend = (id: string) => {
    setAddedFriends([...addedFriends, id])
  }

  return (
    <div className="flex-1 flex flex-col bg-background h-screen overflow-hidden">
      {/* Header */}
      <div className="h-16 border-b border-border flex items-center px-8 bg-card shrink-0">
        <h2 className="text-2xl font-bold text-foreground">Discover</h2>
      </div>

      {/* Search Bar */}
      <div className="p-8 border-b border-border bg-card shrink-0">
        <div className="relative max-w-3xl mx-auto">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search for clubs, study groups, or friends..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 h-12 text-lg bg-secondary/50 border-0 rounded-xl focus-visible:ring-primary/20"
          />
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto p-8 space-y-10">

        {/* Empty State / Initial View */}
        {!searchQuery && (
          <div className="text-center py-20 animate-in fade-in duration-500">
            <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <Search className="w-10 h-10 text-primary" />
            </div>
            <h3 className="text-2xl font-bold mb-2">Find your community</h3>
            <p className="text-muted-foreground max-w-md mx-auto">
              Search for study groups, clubs, or classmates to start collaborating and making new friends.
            </p>
          </div>
        )}

        {/* Groups Section */}
        {filteredGroups.length > 0 && searchQuery && (
          <div className="animate-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <h3 className="text-lg font-bold text-foreground uppercase tracking-wide">Groups & Clubs</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredGroups.map((group) => {
                const isJoined = joinedGroups.includes(group.id)
                return (
                  <Card key={group.id} className="p-6 bg-card border-border hover:border-primary/50 hover:shadow-lg transition-all duration-300 group">
                    <div className="flex items-start gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center text-3xl flex-shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                        {group.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-lg text-foreground truncate">{group.name}</h4>
                        <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
                          <Users className="w-4 h-4" />
                          {group.memberCount} members
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-muted-foreground mt-4 line-clamp-2">
                      Join this group to collaborate on projects and share notes with peers.
                    </p>

                    <Button
                      className={`w-full mt-5 transition-all duration-300 ${isJoined ? "bg-green-500 hover:bg-green-600 text-white" : "bg-primary hover:bg-primary/90"}`}
                      size="lg"
                      onClick={() => handleJoinGroup(group.id)}
                      disabled={isJoined}
                    >
                      {isJoined ? (
                        <>
                          <Check className="w-4 h-4 mr-2" />
                          Joined
                        </>
                      ) : (
                        <>
                          <Users className="w-4 h-4 mr-2" />
                          Join Group
                        </>
                      )}
                    </Button>
                  </Card>
                )
              })}
            </div>
          </div>
        )}

        {/* Friends Section */}
        {filteredFriends.length > 0 && searchQuery && (
          <div className="animate-in slide-in-from-bottom-4 duration-500 delay-100">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-accent/10 rounded-lg">
                <UserPlus className="w-5 h-5 text-accent" />
              </div>
              <h3 className="text-lg font-bold text-foreground uppercase tracking-wide">Students</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredFriends.map((friend) => {
                const isAdded = addedFriends.includes(friend.id)
                return (
                  <Card key={friend.id} className="p-6 bg-card border-border hover:border-primary/50 hover:shadow-lg transition-all duration-300">
                    <div className="flex items-center gap-4">
                      <UserAvatar name={friend.name} avatar={friend.avatar} size="lg" showStatus status={friend.status} />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-lg text-foreground truncate">{friend.name}</h4>
                        <p className="text-sm text-muted-foreground">@{friend.username}</p>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="text-xs px-2 py-1 bg-secondary rounded-full text-secondary-foreground">CS Major</span>
                      <span className="text-xs px-2 py-1 bg-secondary rounded-full text-secondary-foreground">2nd Year</span>
                    </div>
                    <Button
                      variant={isAdded ? "outline" : "default"}
                      className={`w-full mt-5 transition-all ${isAdded ? "border-green-500 text-green-500 hover:bg-green-50" : "bg-primary hover:bg-primary/90"}`}
                      size="sm"
                      onClick={() => handleAddFriend(friend.id)}
                      disabled={isAdded}
                    >
                      {isAdded ? (
                        <>
                          <Check className="w-4 h-4 mr-2" />
                          Request Sent
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-4 h-4 mr-2" />
                          Add Friend
                        </>
                      )}
                    </Button>
                  </Card>
                )
              })}
            </div>
          </div>
        )}

        {/* No Results */}
        {searchQuery && filteredFriends.length === 0 && filteredGroups.length === 0 && (
          <div className="text-center py-20 opacity-70">
            <p className="text-xl font-medium text-foreground">No results found for "{searchQuery}"</p>
            <p className="text-muted-foreground mt-2">Try checking for typos or use fewer keywords</p>
          </div>
        )}
      </div>
    </div>
  )
}
