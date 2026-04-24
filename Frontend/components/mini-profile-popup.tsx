"use client"

import { MessageCircle, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import UserAvatar from "./user-avatar"
import type { User } from "@/lib/dummy-data"

interface MiniProfilePopupProps {
  user: User
  onClose: () => void
  onMessage: (userId: string) => void
  position: { x: number; y: number }
}

export default function MiniProfilePopup({ user, onClose, onMessage, position }: MiniProfilePopupProps) {
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <Card
        className="fixed z-50 w-80 p-4 bg-popover/95 backdrop-blur-sm border-border shadow-lg fade-in"
        style={{
          left: `${position.x}px`,
          top: `${position.y}px`,
        }}
      >
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <UserAvatar name={user.name} avatar={user.avatar} size="lg" showStatus status={user.status} />
            <div>
              <h3 className="font-semibold text-popover-foreground">{user.name}</h3>
              <p className="text-sm text-muted-foreground">@{user.username}</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
            <X className="w-4 h-4" />
          </Button>
        </div>

        {user.college && (
          <div className="mb-2">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium">College:</span> {user.college}
            </p>
          </div>
        )}

        {user.bio && (
          <div className="mb-4">
            <p className="text-sm text-popover-foreground">{user.bio}</p>
          </div>
        )}

        <div className="flex items-center gap-2 text-sm">
          <span
            className={`w-2 h-2 rounded-full ${
              user.status === "online" ? "bg-green-500" : user.status === "away" ? "bg-yellow-500" : "bg-gray-400"
            }`}
          />
          <span className="text-muted-foreground capitalize">{user.status}</span>
        </div>

        <Button
          className="w-full mt-4 bg-primary hover:bg-primary/90"
          onClick={() => {
            onMessage(user.id)
            onClose()
          }}
        >
          <MessageCircle className="w-4 h-4 mr-2" />
          Message
        </Button>
      </Card>
    </>
  )
}
