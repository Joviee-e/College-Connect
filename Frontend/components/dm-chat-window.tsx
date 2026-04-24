"use client"
// components/dm-chat-window.tsx


import { useState, useEffect, useRef } from "react"
import { Send, Paperclip, Smile, Loader2, CheckCheck, Check, FileText, Image as ImageIcon, X, Trash2, MoreVertical, Download, User as UserIcon, AlertCircle, ArrowLeft } from "lucide-react"
import { EmojiClickData, Theme } from "emoji-picker-react"
import dynamic from "next/dynamic"

const EmojiPicker = dynamic(() => import("emoji-picker-react"), {
  ssr: false,
  loading: () => <Loader2 className="w-8 h-8 animate-spin text-muted-foreground m-8" />
})
import { useRouter } from "next/navigation"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import UserAvatar from "./user-avatar"
import { usePresence } from "@/hooks/use-presence"
import {
  getChatHistory,
  markConversationSeen,
  markMessageDelivered,
  deleteMessage,
  uploadFileToStorage,
} from "@/services/messaging-api";
import { sendMessage, subscribeToMessages } from "@/services/firebase-messaging";
import type { ChatMessage } from "@/services/firebase-messaging";


import { useAuth } from "@/hooks/use-auth"
import { type Friend } from "@/lib/dummy-data"
import { cn } from "@/lib/utils"

interface DMChatWindowProps {
  friend: Friend
  conversationId: string
}

interface MessageWithStatus extends Omit<ChatMessage, 'attachment'> {
  loading?: boolean
  attachment?: {
    name: string
    type: string
    url?: string
    data?: string // Keep for backward compatibility or optimistic UI
  }
}

export default function DMChatWindow({ friend, conversationId }: DMChatWindowProps) {
  const { user } = useAuth()
  const router = useRouter()

  // Debug user avatar
  useEffect(() => {
    console.log("👤 DEBUG: Current User:", user?.uid);
    console.log("👤 DEBUG: photoURL:", user?.photoURL);
    console.log("👤 DEBUG: displayName:", user?.displayName);
  }, [user]);

  // Updated 10MB limit
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const [messageText, setMessageText] = useState("")
  const [messages, setMessages] = useState<MessageWithStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [hasMore, setHasMore] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const isNearBottomRef = useRef(true)
  const userJustSentRef = useRef(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const inputRef = useRef<HTMLInputElement>(null) // Ref for text input
  const { presence } = usePresence(friend.id)
  const unsubscribeRef = useRef<(() => void) | null>(null)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [currentUserAvatar, setCurrentUserAvatar] = useState<string | undefined>(undefined)
  const [friendAvatar, setFriendAvatar] = useState<string | undefined>(friend.avatar || undefined)
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null)

  // Track whether user is near bottom
  const handleScroll = () => {
    const el = messagesContainerRef.current
    if (!el) return
    const { scrollHeight, scrollTop, clientHeight } = el
    isNearBottomRef.current = scrollHeight - scrollTop - clientHeight < 100
  }

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setActiveMenuId(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  // Fetch current user's avatar from auth/local cache
  useEffect(() => {
    if (!user?.uid) return;

    if (user.photoURL) setCurrentUserAvatar(user.photoURL);

    try {
      const raw = localStorage.getItem("user");
      if (raw) {
        const parsed = JSON.parse(raw);
        const avatar = parsed?.avatar || parsed?.photoURL;
        if (avatar) setCurrentUserAvatar(avatar);
      }
    } catch {
      // ignore malformed cache
    }
  }, [user]);

  // Keep friend's avatar from props
  useEffect(() => {
    if (!friend.id) return;
    if (friend.avatar) setFriendAvatar(friend.avatar);
  }, [friend.id, friend.avatar]);

  const onEmojiClick = (emojiData: EmojiClickData) => {
    // Insert emoji at cursor position
    const input = inputRef.current
    if (input) {
      const start = input.selectionStart || 0
      const end = input.selectionEnd || 0
      const text = messageText
      const newText = text.substring(0, start) + emojiData.emoji + text.substring(end)
      setMessageText(newText)

      // Move cursor after emoji
      setTimeout(() => {
        input.selectionStart = input.selectionEnd = start + emojiData.emoji.length
        input.focus()
      }, 0)
    } else {
      setMessageText((prev) => prev + emojiData.emoji)
    }
  }

  // Subscribe to real-time message updates
  useEffect(() => {
    if (!conversationId) return

    setLoading(true)

    // Mark as seen immediately when entering
    markConversationSeen(conversationId).catch(console.error)

    const unsubscribe = subscribeToMessages(
      conversationId,
      (updatedMessages) => {
        setMessages(updatedMessages)
        setLoading(false)
        setError(false)
        markConversationSeen(conversationId).catch(console.error)

        // Only auto-scroll if near the bottom or if the current user just sent a message
        if (isNearBottomRef.current || userJustSentRef.current) {
          setTimeout(() => {
            scrollRef.current?.scrollIntoView({ behavior: "smooth" })
            userJustSentRef.current = false // Reset after scrolling
          }, 100)
        }
      },
      (error) => {
        console.error("Error listening to messages:", error)
        setError(true)
        setLoading(false)
      }
    )

    unsubscribeRef.current = unsubscribe
    return () => unsubscribe()
  }, [conversationId])

  const handleSend = async () => {
    const textToSend = messageText.trim();

    // Allow sending if there's text OR a file
    if ((!textToSend && !selectedFile) || !user?.uid) return
    if (sending) return

    if (selectedFile && selectedFile.size > MAX_FILE_SIZE) {
      alert(`File is too large. Max size is 10MB. (Check Firebase Storage Rules if this error persists for smaller files)`);
      return;
    }

    const tempId = `temp-${Date.now()}`
    const clientMessageId =
      (typeof crypto !== "undefined" && "randomUUID" in crypto)
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`

    // Create optimistic message
    const tempMessage: MessageWithStatus = {
      id: tempId,
      conversationId,
      senderId: user.uid,
      receiverId: friend.id,
      text: textToSend,
      status: "sent",
      clientMessageId,
      createdAt: new Date() as any,
      loading: true,
      attachment: selectedFile ? {
        name: selectedFile.name,
        type: selectedFile.type,
        url: URL.createObjectURL(selectedFile) // Optimistic URL
      } : undefined
    }

    // Add optimistic message to UI immediately
    setMessages((prev) => [...prev, tempMessage])

    // Scroll to bottom since user sent a message
    userJustSentRef.current = true

    // Clear input immediately for better UX
    setMessageText("")
    setSelectedFile(null)
    setSending(true)

    try {
      // Process file if exists
      let attachmentData = undefined;
      if (selectedFile) {
        try {
          // Use the new backend proxy upload
          const downloadUrl = await uploadFileToStorage(selectedFile);

          attachmentData = {
            name: selectedFile.name,
            type: selectedFile.type,
            url: downloadUrl
          };
        } catch (uploadError: any) {
          console.error("File upload failed:", uploadError);
          // Check for permission denied (often due to rules)
          if (uploadError.code === 'storage/unauthorized') {
            throw new Error("Upload failed: Permission denied. Please check Firebase Storage Rules file size limits.");
          }
          throw new Error(`Failed to upload file: ${uploadError.message}`);
        }
      }

      const actualText = textToSend;

      const sentMessage = await sendMessage(friend.id, actualText, attachmentData, clientMessageId)

      // Remove temp message and add real message only if not already present
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => m.id !== tempId)
        const exists = withoutTemp.some((m) =>
          m.id === sentMessage.id ||
          (m.clientMessageId && sentMessage.clientMessageId && m.clientMessageId === sentMessage.clientMessageId)
        )
        return exists ? withoutTemp : withoutTemp.concat([{ ...sentMessage }])
      })

      // Mark as delivered after sending
      setTimeout(() => {
        markMessageDelivered(sentMessage.id, conversationId).catch(console.error)
      }, 500)
    } catch (error: any) {
      console.error("Error sending message:", error)
      alert(`${error.message || "Unknown error"}`);
      // Remove temp message on error
      setMessages((prev) => prev.filter((m) => m.id !== tempId))

      // Restore state so user can retry
      setMessageText(textToSend)
      if (tempMessage.attachment && selectedFile) {
        setSelectedFile(selectedFile)
      }
    } finally {
      setSending(false)
    }
  }

  const handleDelete = async (messageId: string) => {
    console.log("🗑️ Deleting message:", messageId);

    // Optimistic delete: Remove from UI immediately
    const previousMessages = [...messages];
    setMessages((prev) => prev.filter(m => m.id !== messageId));

    try {
      await deleteMessage(messageId)
      console.log("✅ Message deleted in backend");
    } catch (error: any) {
      console.error("Failed to delete message:", error)
      alert(`Failed to delete message: ${error.message || "Unknown error"}`)

      // Revert optimistic update on error
      setMessages(previousMessages);
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "seen":
        return <CheckCheck className="w-3 h-3 text-blue-500" />
      case "delivered":
        return <CheckCheck className="w-3 h-3 text-gray-500" />
      case "sent":
        return <Check className="w-3 h-3 text-gray-500" />
      default:
        return null
    }
  }

  const isOnline = presence?.state === "online" || presence?.status === "online"
  const statusText = (() => {
    if (isOnline) return "Online"
    const rawLastSeen = presence?.lastSeen || presence?.lastChanged
    if (!rawLastSeen) return "Offline"
    const lastSeenDate = new Date(rawLastSeen)
    if (Number.isNaN(lastSeenDate.getTime())) return "Offline"
    return `Last seen ${lastSeenDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
  })()

  const navigateToProfile = () => {
    console.log("👤 Navigating to profile:", friend.id);
    if (friend.id) {
      router.push(`/profile/${friend.id}`)
    } else {
      console.warn("⚠️ Cannot navigate: friend.id is missing");
    }
  }

  return (
    <div className="flex-1 flex flex-col bg-background h-full overflow-hidden relative">
      {/* Header */}
      <div className="h-14 border-b border-border flex items-center justify-between px-3 md:px-6 bg-card flex-shrink-0 z-10">
        <div className="flex items-center gap-2 md:gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => router.push("/dms")}
            aria-label="Back to conversations"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div
            className="flex items-center gap-3 cursor-pointer hover:bg-accent/50 p-1 rounded-lg transition-colors min-w-0"
            onClick={navigateToProfile}
          >
            <UserAvatar
              name={friend.name}
              avatar={friendAvatar}
              size="sm"
              showStatus
              status={isOnline ? "online" : "offline"}
            />
            <div className="min-w-0">
              <h3 className="font-semibold text-card-foreground hover:underline truncate">{friend.name}</h3>
              <p className="text-xs text-muted-foreground truncate">{statusText}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-hidden relative">
        <div
          ref={messagesContainerRef}
          onScroll={handleScroll}
          className="h-full overflow-y-auto p-4 scrollbar-hide [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
        >
          <div className="space-y-4 max-w-4xl mx-auto pb-4">
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-red-500">
                <AlertCircle className="w-8 h-8 mb-2" />
                <p>Failed to load messages.</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => window.location.reload()}
                >
                  Retry
                </Button>
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">
                  No messages yet. Start the conversation!
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isCurrentUser = msg.senderId === user?.uid

                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${isCurrentUser ? "flex-row-reverse" : "flex-row"} group`}
                  >
                    <UserAvatar
                      name={isCurrentUser ? (user?.displayName || "You") : friend.name}
                      avatar={isCurrentUser ? currentUserAvatar : friendAvatar}
                      size="sm"
                      className="flex-shrink-0"
                    />
                    <div className={`flex flex-col ${isCurrentUser ? "items-end" : "items-start"} max-w-[70%] min-w-0`}>
                      <div
                        className={`relative px-4 py-2 rounded-lg ${isCurrentUser
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-foreground"
                          } ${msg.loading ? "opacity-60" : ""} ${isCurrentUser && !msg.isDeleted && !msg.loading ? "pr-10" : ""} group relative`}
                      >


                        {/* Delete Menu (Only for current user and not deleted) */}
                        {isCurrentUser && !msg.isDeleted && !msg.loading && (
                          <div className="absolute top-2 right-2 z-50" onClick={(e) => e.stopPropagation()}>
                            <div className="relative">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 p-0 bg-background/20 hover:bg-black/20 rounded-full backdrop-blur-sm shadow-sm text-foreground"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveMenuId(activeMenuId === msg.id ? null : msg.id);
                                }}
                              >
                                <MoreVertical className="h-3 w-3" />
                              </Button>

                              {activeMenuId === msg.id && (
                                <div className="absolute right-0 mt-1 w-32 bg-popover text-popover-foreground shadow-md rounded-md border border-border py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                                  <button
                                    className="w-full flex items-center px-2 py-2 text-sm text-red-500 hover:bg-accent hover:text-red-600 transition-colors text-left"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDelete(msg.id);
                                      setActiveMenuId(null);
                                    }}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {msg.attachment && !msg.isDeleted && (
                          <div className="mb-2">
                            {/* Image Attachment */}
                            {msg.attachment.type.startsWith("image/") ? (
                              <div className="rounded-lg overflow-hidden mb-1">
                                {msg.attachment.url || msg.attachment.data ? (
                                  <a
                                    href={msg.attachment.url || msg.attachment.data}
                                    download={msg.attachment.name}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block cursor-pointer hover:opacity-90 transition-opacity"
                                  >
                                    <img
                                      src={msg.attachment.url || msg.attachment.data}
                                      alt={msg.attachment.name}
                                      className="max-w-full h-auto max-h-[200px] object-cover rounded"
                                    />
                                  </a>
                                ) : (
                                  <div className="bg-secondary/50 p-2 rounded-lg flex items-center gap-2">
                                    <ImageIcon className="w-4 h-4" />
                                    <span className="text-xs truncate max-w-[150px]">{msg.attachment.name}</span>
                                  </div>
                                )}
                              </div>
                            ) : (
                              /* Generic File Attachment */
                              <a
                                href={msg.attachment.url || msg.attachment.data || "#"}
                                download={msg.attachment.name}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`bg-secondary/50 p-2 rounded-lg flex items-center gap-2 ${msg.attachment.url || msg.attachment.data ? 'cursor-pointer hover:bg-secondary/70 transition-colors' : 'cursor-not-allowed opacity-60'}`}
                                onClick={(e) => {
                                  if (!msg.attachment?.url && !msg.attachment?.data) {
                                    e.preventDefault();
                                    alert("File data not available");
                                  }
                                }}
                              >
                                <FileText className="w-4 h-4" />
                                <span className="text-xs truncate max-w-[150px]">{msg.attachment.name}</span>
                                {(msg.attachment.url || msg.attachment.data) && (
                                  <span className="text-xs text-muted-foreground ml-auto bg-background/50 p-1 rounded-full">
                                    <Download className="w-4 h-4" />
                                  </span>
                                )}
                              </a>
                            )}
                          </div>
                        )}
                        <p
                          className="text-sm"
                          style={{ wordBreak: "break-word", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}
                        >
                          {msg.attachment?.name && msg.text === `Sent a file: ${msg.attachment.name}` ? (
                            <span className="italic opacity-70">
                              Sent a file: {msg.attachment?.name}
                            </span>
                          ) : msg.text}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 mt-1">
                        {!isCurrentUser && (
                          <span className="text-[10px] sm:text-xs font-medium text-muted-foreground mr-1">
                            {friend.name}
                          </span>
                        )}
                        <span className="text-[10px] sm:text-xs text-muted-foreground">
                          <span className="text-[10px] sm:text-xs text-muted-foreground">
                            {(() => {
                              const date = msg.createdAt;
                              if (!date) return "";
                              try {
                                if (typeof date === 'string') {
                                  return new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                                }
                                if (date instanceof Date) {
                                  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                                }
                                if (typeof date === "object" && date && "seconds" in date && typeof date.seconds === "number") {
                                  return new Date(date.seconds * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                                }
                              } catch (e) {
                                return "";
                              }
                              return "";
                            })()}
                          </span>
                        </span>
                        {isCurrentUser && getStatusIcon(msg.status)}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
            <div ref={scrollRef} className="pb-1" />
          </div>
        </div>
      </div>

      {/* Input */}
      <div className="p-4 border-t border-border bg-card flex-shrink-0 z-20">
        <div className="max-w-4xl mx-auto">
          {/* Selected File Preview - Above Input */}
          {selectedFile && (
            <div className="mb-2 p-2 bg-secondary/30 border border-border rounded-lg flex items-center gap-3">
              {selectedFile.type.startsWith('image/') ? (
                <div className="h-10 w-10 relative rounded overflow-hidden flex-shrink-0">
                  <img
                    src={URL.createObjectURL(selectedFile)}
                    alt="Preview"
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="h-10 w-10 bg-muted flex items-center justify-center rounded flex-shrink-0">
                  <FileText className="h-5 w-5 text-muted-foreground" />
                </div>
              )}
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-sm font-medium truncate">{selectedFile.name}</span>
                <span className="text-xs text-muted-foreground">
                  {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                </span>
              </div>
              <button
                onClick={() => {
                  setSelectedFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="ml-2 hover:bg-muted p-1 rounded-full transition-colors flex-shrink-0"
              >
                <X className="w-4 h-4 text-muted-foreground hover:text-foreground" />
              </button>
            </div>
          )}

          <div className="relative flex gap-3 items-end bg-secondary/30 p-2 rounded-xl border border-border focus-within:ring-2 ring-primary/20 transition-all">
            <Button
              variant="ghost"
              size="icon"
              className="flex-shrink-0 text-muted-foreground hover:text-foreground"
              onClick={() => fileInputRef.current?.click()}
            >
              <Paperclip className="w-5 h-5" />
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    if (file.size > MAX_FILE_SIZE) {
                      alert(`File is too large. Max size is 10MB.`);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                      return;
                    }
                    console.log("Selected file:", file);
                    setSelectedFile(file);
                  }
                }}
              />
            </Button>


            <Input
              ref={inputRef}
              placeholder={`Message @${friend.name || "user"}`}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  handleSend()
                }
              }}
              disabled={sending}
              className="flex-1"
            />

            {/* Emoji Picker - Manual Positioning */}
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                className={cn("flex-shrink-0 text-muted-foreground hover:text-foreground", showEmojiPicker && "text-primary bg-primary/10")}
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              >
                <Smile className="w-5 h-5" />
              </Button>

              {showEmojiPicker && (
                <div className="absolute bottom-12 right-0 z-50 shadow-xl rounded-xl border border-border bg-card">
                  {/* Backdrop to close */}
                  <div
                    className="fixed inset-0 z-[-1]"
                    onClick={() => setShowEmojiPicker(false)}
                  />
                  <EmojiPicker
                    onEmojiClick={(data) => {
                      onEmojiClick(data);
                      // Optional: keep open or close after selection
                      // setShowEmojiPicker(false); 
                    }}
                    theme={Theme.AUTO}
                    width={320}
                    height={400}
                  />
                </div>
              )}
            </div>
            <Button
              onClick={handleSend}
              disabled={sending || (!messageText.trim() && !selectedFile)}
              className="flex-shrink-0 bg-primary hover:bg-primary/90"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

