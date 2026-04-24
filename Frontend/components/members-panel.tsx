"use client"

import { useState } from "react"
import UserAvatar from "./user-avatar"

type Member = {
  id: string
  name: string
  role: string
  avatar?: string
}

interface MembersPanelProps {
  members: Member[]
}

export default function MembersPanel({ members }: MembersPanelProps) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div
      className={`bg-card border-l border-border flex flex-col transition-all duration-200 ease-in-out hidden md:flex ${
        expanded ? "md:w-60" : "md:w-[60px]"
      }`}
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
    >
      <div className="p-4 border-b border-border">
        {expanded ? (
          <h3 className="font-semibold text-sm">Members - {members.length}</h3>
        ) : (
          <h3 className="font-semibold text-sm text-center">{members.length}</h3>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {members.map((user) => (
          <div
            key={user.id}
            className={`flex items-center p-2 rounded-lg hover:bg-accent ${
              expanded ? "gap-3" : "justify-center"
            }`}
          >
            <UserAvatar name={user.name} avatar={user.avatar} size="sm" />
            {expanded && <span className="text-sm truncate">{user.name}</span>}
            {expanded && <span className="ml-auto text-xs text-muted-foreground truncate">{user.role}</span>}
          </div>
        ))}
      </div>
    </div>
  )
}
