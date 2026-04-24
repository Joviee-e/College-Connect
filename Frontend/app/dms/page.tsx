"use client"

import { useState } from "react"
import DirectMessages from "@/components/direct-messages"
import DMChatWindow from "@/components/dm-chat-window"

export default function DMsPage() {
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null)
  const [selectedFriend, setSelectedFriend] = useState<any | null>(null)

  return (
    <div className="h-full flex w-full overflow-hidden bg-background">

      {/* LEFT: Conversations List */}
      <div className={selectedFriend ? "hidden md:flex" : "flex"}>
        <DirectMessages
          selectedConversationId={selectedConversationId || undefined}
          onSelectConversation={(conversationId, friend) => {
            setSelectedConversationId(conversationId)
            setSelectedFriend(friend)
          }}
        />
      </div>

      {/* RIGHT: Chat Window OR Placeholder */}
      {selectedFriend && selectedConversationId ? (
        <DMChatWindow
          friend={selectedFriend}
          conversationId={selectedConversationId}
        />
      ) : (
        <div className="hidden md:flex flex-1 items-center justify-center text-center">
          <div>
            <p className="text-sm text-muted-foreground">
              Select a friend or conversation to start chatting
            </p>
          </div>
        </div>
      )}

    </div>
  )
}
