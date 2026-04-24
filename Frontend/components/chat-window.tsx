"use client"

import { useState, useRef } from "react"
import { Send, Paperclip, Smile } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function ChatWindow() {
  const MAX_FILE_SIZE = 10 * 1024 * 1024
  const [messageText, setMessageText] = useState("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const sendLockRef = useRef<number>(0)

  const handleSend = () => {
    const now = Date.now()
    if (now - sendLockRef.current < 300) return
    sendLockRef.current = now
    if (!messageText.trim()) return
    setMessageText("")
  }

  return (
    <div className="flex-1 flex flex-col bg-background">
      {/* EMPTY STATE */}
      <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
        <p className="text-sm">No messages yet</p>
        <p className="text-xs mt-1">Start the conversation 🚀</p>
      </div>

      {/* INPUT */}
      <div className="p-4 border-t border-border">
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
          >
            <Paperclip className="w-5 h-5" />
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                if (file.size > MAX_FILE_SIZE) {
                  alert("File is too large. Max size is 10MB.")
                  if (fileInputRef.current) fileInputRef.current.value = ""
                  return
                }
                setSelectedFile(file)
              }}
            />
          </Button>

          <Input
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Type a message..."
            className="flex-1 bg-secondary border-0"
          />

          <Button variant="ghost" size="icon">
            <Smile className="w-5 h-5" />
          </Button>

          <Button onClick={handleSend} size="icon">
            <Send className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </div>
  )
}
