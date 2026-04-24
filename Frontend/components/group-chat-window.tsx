"use client"

import { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { useAuth } from "@/hooks/use-auth"
import { getPublicUserProfile } from "@/services/auth-api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import UserAvatar from "@/components/user-avatar"
import { uploadFileToStorage } from "@/services/messaging-api"
import { API_BASE_URL } from "@/lib/api"
import {
  FileText,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  Send,
  X,
  Trash2,
  Pin,
  PinOff,
  Smile,
  MoreVertical,
} from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { EmojiClickData, Theme } from "emoji-picker-react"
import dynamic from "next/dynamic"
import { cn } from "@/lib/utils"

const EmojiPicker = dynamic(() => import("emoji-picker-react"), {
  ssr: false,
  loading: () => <Loader2 className="w-8 h-8 animate-spin text-muted-foreground m-8" />,
})

const API = API_BASE_URL
const SCROLL_THRESHOLD = 100
// ✅ UTF-8 SAFE: Emojis stored as raw strings (no encoding/escaping)
// Decoded from mojibake: "ðŸ'" → "👍" etc
const REACTION_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🔥", "👏", "🎉"]

type GroupMessage = {
  id: string
  groupId: string
  senderId: string
  text: string
  createdAt: any
  clientMessageId?: string
  deleted?: boolean
  reactions?: Record<string, string>
  attachment?: { name: string; type: string; url?: string }
}

export default function GroupChatWindow({ groupId }: { groupId: string }) {
  const { user } = useAuth()
  const [messages, setMessages] = useState<GroupMessage[]>([])
  const [userMap, setUserMap] = useState<Record<string, { name?: string; avatar?: string }>>({})
  const [messageText, setMessageText] = useState("")
  const [sending, setSending] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(true)

  // Group metadata
  const [groupAdmins, setGroupAdmins] = useState<string[]>([])
  const [pinnedMessage, setPinnedMessage] = useState<{
    messageId: string;
    text: string;
    senderId: string;
    expiresAt?: string;
  } | null>(null)
  // Duration submenu: which message id has the pin-duration picker open
  const [pinnedDurationMenuId, setPinnedDurationMenuId] = useState<string | null>(null)

  // Menu state â€” exactly like DM activeMenuId
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null)
  // Sub-panel state: "react" emoji picker open for which message
  const [reactPanelId, setReactPanelId] = useState<string | null>(null)

  // Confirm delete
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  // Input-bar emoji picker
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)

  // Current user avatar from Firestore (Auth photoURL may be empty)
  const [currentUserAvatar, setCurrentUserAvatar] = useState<string | undefined>(undefined)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const isNearBottomRef = useRef(true)
  const shouldScrollAfterSendRef = useRef(false)
  const isFirstLoadRef = useRef(true)
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const attemptedSenderLookupRef = useRef<Set<string>>(new Set())

  const MAX_FILE_SIZE = 10 * 1024 * 1024
  const isAdmin = groupAdmins.includes(user?.uid || "")

  // â”€â”€ Click-outside: close menus (exactly like DM) â”€â”€
  useEffect(() => {
    const close = () => { setActiveMenuId(null); setReactPanelId(null); setPinnedDurationMenuId(null) }
    window.addEventListener("click", close)
    return () => window.removeEventListener("click", close)
  }, [])

  // â”€â”€ Fetch current user's avatar from auth/local cache â”€â”€
  useEffect(() => {
    if (!user?.uid) return
    if (user.photoURL) setCurrentUserAvatar(user.photoURL)
    try {
      const raw = localStorage.getItem("user")
      if (raw) {
        const localUser = JSON.parse(raw)
        const cachedAvatar = localUser?.avatar || localUser?.photoURL
        if (cachedAvatar) setCurrentUserAvatar(cachedAvatar)
      }
    } catch {
      // ignore malformed cache
    }
  }, [user])

  // â”€â”€ Scroll helpers â”€â”€
  const checkNearBottom = useCallback(() => {
    const el = messagesContainerRef.current
    if (!el) return true
    return el.scrollHeight - el.scrollTop - el.clientHeight <= SCROLL_THRESHOLD
  }, [])

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = messagesContainerRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior })
  }, [])

  const handleScroll = useCallback(() => {
    isNearBottomRef.current = checkNearBottom()
  }, [checkNearBottom])

  const scrollToMessage = (msgId: string) => {
    // Try ref map first, then document ID fallback
    const el = messageRefs.current[msgId] || document.getElementById(`msg-${msgId}`)
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" })
      el.classList.add("ring-2", "ring-primary/50")
      setTimeout(() => el.classList.remove("ring-2", "ring-primary/50"), 2000)
    }
  }

  // â”€â”€ Fetch group meta â”€â”€
  const fetchGroupMeta = useCallback(async () => {
    if (!user) return
    const token = await user.getIdToken()
    try {
      const res = await fetch(`${API}/api/groups/${groupId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const data = await res.json()
      setGroupAdmins(data.admins || [])
      const pm = data.pinnedMessage
      if (pm && typeof pm === "object" && pm.messageId) {
        const expiresAt = pm.expiresAt ? new Date(pm.expiresAt) : null
        if (expiresAt && expiresAt < new Date()) {
          setPinnedMessage(null)
        } else {
          setPinnedMessage(pm)
        }
      } else {
        setPinnedMessage(null)
      }
    } catch { /* ignore */ }
  }, [groupId, user])

  // â”€â”€ Message polling (3 s) â€” unchanged from original â”€â”€
  useEffect(() => {
    if (!groupId || !user) return

    let isMounted = true
    const markGroupRead = async () => {
      const token = await user.getIdToken()
      await fetch(`${API}/api/groups/${groupId}/mark-read`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      })
    }

    const fetchMessages = async () => {
      if (!user) return
      const token = await user.getIdToken()
      const res = await fetch(`${API}/api/groups/${groupId}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const data = await res.json()
      const list = (data.messages || []) as GroupMessage[]
      const seen = new Set<string>()
      const deduped = list.filter((m) => {
        const key = m.clientMessageId || m.id
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      if (!isMounted) return
      setMessages(deduped)
      markGroupRead().catch(() => { })
      if (isFirstLoadRef.current) {
        isFirstLoadRef.current = false
        setLoading(false)
        setTimeout(() => scrollToBottom("auto"), 50)
      } else if (shouldScrollAfterSendRef.current) {
        // User just sent â€” always scroll
        shouldScrollAfterSendRef.current = false
        setTimeout(() => scrollToBottom("smooth"), 50)
      } else if (isNearBottomRef.current) {
        // Only scroll if already near bottom
        setTimeout(() => scrollToBottom("smooth"), 50)
      }
      // If user scrolled up â†’ do nothing
    }

    setLoading(true)
    isFirstLoadRef.current = true
    fetchGroupMeta()
    markGroupRead().catch(() => { })
    fetchMessages()
    const msgInterval = setInterval(fetchMessages, 3000)
    const metaInterval = setInterval(fetchGroupMeta, 3000)
    return () => { isMounted = false; clearInterval(msgInterval); clearInterval(metaInterval) }
  }, [groupId, user, fetchGroupMeta, scrollToBottom])

  // Removed: the send-scroll is now handled inside fetchMessages
  // to avoid double-scroll when polling arrives before the optimistic update

  // â”€â”€ Load sender info â”€â”€
  const grouped = useMemo(() => messages, [messages])
  useEffect(() => {
    const ids = Array.from(new Set(messages.map((m) => m.senderId))).filter(Boolean)
    const missing = ids.filter((id) => {
      const cached = userMap[id]
      const needsLookup = !cached?.name || !cached?.avatar
      return needsLookup && !attemptedSenderLookupRef.current.has(id)
    })
    if (missing.length === 0) return
    const load = async () => {
      const updates: Record<string, { name?: string; avatar?: string }> = {}
      const token = user
        ? await user.getIdToken().catch(() => null)
        : (typeof window !== "undefined" ? localStorage.getItem("authToken") : null)

      await Promise.all(missing.map(async (uid) => {
        attemptedSenderLookupRef.current.add(uid)
        const current = userMap[uid] || {}
        let resolvedName = current.name
        let resolvedAvatar = current.avatar

        if (!resolvedName || !resolvedAvatar) {
          try {
            const pub = await getPublicUserProfile(uid)
            if (pub) {
              resolvedName = resolvedName || (pub as any)?.name || (pub as any)?.displayName || (pub as any)?.username
              resolvedAvatar = resolvedAvatar || (pub as any)?.avatar || (pub as any)?.photoURL
            }
          } catch {
            // ignore
          }
        }

        if ((!resolvedName || !resolvedAvatar) && token) {
          try {
            const res = await fetch(`${API}/api/user/${uid}`, {
              headers: { Authorization: `Bearer ${token}` },
            })
            if (res.ok) {
              const secured = await res.json()
              resolvedName = resolvedName || secured?.name || secured?.displayName || secured?.username
              resolvedAvatar = resolvedAvatar || secured?.avatar || secured?.photoURL
            }
          } catch {
            // ignore
          }
        }

        if (!resolvedName && uid === user?.uid) {
          resolvedName = user.displayName || user.email?.split("@")[0] || "You"
        }

        if (resolvedName || resolvedAvatar) {
          updates[uid] = { name: resolvedName, avatar: resolvedAvatar }
        }
      }))
      if (Object.keys(updates).length > 0) setUserMap((prev) => ({ ...prev, ...updates }))
    }
    load()
  }, [messages, userMap, user])

  // â”€â”€ Send â”€â”€
  const handleSend = async () => {
    if (!user?.uid || sending) return
    const text = messageText.trim()
    if (!text && !selectedFile) return
    if (selectedFile && selectedFile.size > MAX_FILE_SIZE) { alert("File is too large. Max size is 10MB."); return }

    const clientMessageId = typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`
    const tempId = `temp-${Date.now()}`
    const tempMessage: GroupMessage = {
      id: tempId, groupId, senderId: user.uid, text,
      createdAt: new Date() as any, clientMessageId,
      attachment: selectedFile
        ? { name: selectedFile.name, type: selectedFile.type, url: URL.createObjectURL(selectedFile) }
        : undefined,
    }
    shouldScrollAfterSendRef.current = true
    isNearBottomRef.current = true
    setMessages((prev) => [...prev, tempMessage])
    setMessageText("")
    setSelectedFile(null)
    setSending(true)
    try {
      let attachment = undefined
      if (selectedFile) {
        const url = await uploadFileToStorage(selectedFile)
        attachment = { name: selectedFile.name, type: selectedFile.type, url }
      }
      const token = await user.getIdToken()
      const res = await fetch(`${API}/api/groups/${groupId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text, attachment, clientMessageId }),
      })
      if (!res.ok) throw new Error("Failed to send")
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
    } catch (e) {
      console.error(e)
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
      setMessageText(text)
      alert("Failed to send message")
    } finally { setSending(false) }
  }

  // â”€â”€ Delete (after confirm) â”€â”€
  const confirmDeleteMessage = async () => {
    if (!confirmDeleteId || !user) return
    const msgId = confirmDeleteId
    setConfirmDeleteId(null)
    // Optimistic update
    setMessages((prev) => prev.map((m) => m.id === msgId ? { ...m, deleted: true, text: "" } : m))
    // Unpin if it was pinned
    if (pinnedMessage?.messageId === msgId) {
      setPinnedMessage(null)
      try {
        const token = await user.getIdToken()
        await fetch(`${API}/api/groups/${groupId}/pin`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ messageId: null }),
        })
      } catch { /* ignore */ }
    }
    try {
      const token = await user.getIdToken()
      await fetch(`${API}/api/groups/${groupId}/messages/${msgId}/delete`, {
        method: "POST", headers: { Authorization: `Bearer ${token}` },
      })
    } catch { alert("Failed to delete message") }
  }

  // ✅ EMOJI REACTION HANDLER - UTF-8 SAFE
  const handleReact = async (msgId: string, emoji: string) => {
    if (!user) return
    setReactPanelId(null)
    setActiveMenuId(null)
    const token = await user.getIdToken()
    
    // 🔍 DEBUG: Log emoji being sent
    console.log(`[EMOJI REACTION] Sending emoji: "${emoji}" (UTF-8: ${emoji.split('').map(c => '\\u' + c.charCodeAt(0).toString(16)).join('')})`, { msgId, userId: user.uid })
    
    try {
      const res = await fetch(`${API}/api/groups/${groupId}/messages/${msgId}/react`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json; charset=utf-8",
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify({ emoji }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      
      // 🔍 DEBUG: Log emoji received from server
      console.log(`[EMOJI REACTION] Received reactions:`, data.reactions)
      
      setMessages((prev) => prev.map((m) => m.id === msgId ? { ...m, reactions: data.reactions } : m))
    } catch (err) { 
      console.error("[EMOJI REACTION] Failed:", err)
      alert("Failed to add reaction") 
    }
  }

  // â”€â”€ Pin / Unpin â”€â”€
  const handlePin = async (msgId: string, durationHours?: number) => {
    if (!user || !isAdmin) return
    setActiveMenuId(null)
    setPinnedDurationMenuId(null)
    const isUnpin = pinnedMessage?.messageId === msgId && !durationHours
    const token = await user.getIdToken()
    try {
      const body: Record<string, any> = { messageId: isUnpin ? null : msgId }
      if (!isUnpin && durationHours) body.durationHours = durationHours
      const res = await fetch(`${API}/api/groups/${groupId}/pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || `HTTP ${res.status}`)
      }
      if (isUnpin) {
        setPinnedMessage(null)
      } else {
        const localMsg = messages.find((m) => m.id === msgId)
        setPinnedMessage({
          messageId: msgId,
          text: localMsg?.text || "",
          senderId: localMsg?.senderId || "",
        })
      }
    } catch (e: any) { alert("Failed to update pin: " + (e?.message || "Unknown error")) }
  }

  // ✅ REACTIONS DISPLAY - UTF-8 SAFE
  const getReactionSummary = (reactions: Record<string, string> = {}) => {
    const counts: Record<string, number> = {}
    const isMine: Record<string, boolean> = {}
    Object.entries(reactions).forEach(([uid, emoji]) => {
      // 🔍 DEBUG: Verify emoji is valid UTF-8
      if (emoji && emoji.length > 0) {
        counts[emoji] = (counts[emoji] || 0) + 1
        if (uid === user?.uid) isMine[emoji] = true
      }
    })
    const summary = Object.entries(counts).map(([emoji, count]) => ({ emoji, count, isMine: !!isMine[emoji] }))
    if (summary.length > 0) {
      console.log(`[EMOJI RENDER] Reaction summary:`, summary)
    }
    return summary
  }


  return (
    <div className="flex-1 flex flex-col min-h-0 bg-background overflow-hidden">

      {/* -- Pinned Message Banner -- */}
      {pinnedMessage && (() => {
        const fallbackMsg = messages.find((m) => m.id === pinnedMessage.messageId)
        const displayText = pinnedMessage.text || fallbackMsg?.text || ""
        const isDeleted = fallbackMsg?.deleted === true
        return (
          <div
            className="flex items-center gap-2 px-4 py-2 bg-primary/5 border-b border-primary/20 cursor-pointer hover:bg-primary/10 transition-colors flex-shrink-0"
            onClick={() => scrollToMessage(pinnedMessage.messageId)}
          >
            <Pin className="w-3.5 h-3.5 text-primary flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-[10px] text-primary font-semibold uppercase tracking-wide">Pinned Message</p>
              <p className="text-xs text-muted-foreground truncate">
                {isDeleted ? "This message was deleted" : displayText || "Attachment"}
              </p>
            </div>
            {isAdmin && (
              <button
                className="flex-shrink-0 p-1 rounded hover:bg-destructive/10 hover:text-destructive transition-colors"
                title="Unpin"
                onClick={(e) => { e.stopPropagation(); handlePin(pinnedMessage.messageId) }}
              >
                <PinOff className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
            )}
          </div>
        )
      })()}

      {/* â”€â”€ Messages area â”€â”€ */}
      <div
        ref={messagesContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4"
        style={{ scrollbarWidth: "thin", scrollbarColor: "transparent transparent" }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.scrollbarColor = "rgba(0,0,0,0.25) transparent" }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.scrollbarColor = "transparent transparent" }}
      >
        <div className="space-y-4 pb-4">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : grouped.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p>No messages yet</p>
              <p className="text-xs mt-1">Start the conversation</p>
            </div>
          ) : (
            grouped.map((msg) => {
              const isMe = msg.senderId === user?.uid
              const sender = userMap[msg.senderId] || {}
              // Use API-provided name/avatar as fallback while Firestore userMap loads
              const senderName =
                sender.name ||
                (msg as any).senderName ||
                (msg as any).name ||
                (msg as any).displayName ||
                (msg as any).username ||
                ((msg as any).senderEmail ? String((msg as any).senderEmail).split("@")[0] : "") ||
                "Member"
              const senderAvatar =
                sender.avatar ||
                (msg as any).senderPhoto ||
                (msg as any).senderAvatar ||
                (msg as any).photoURL ||
                undefined
              const isPinned = msg.id === pinnedMessage?.messageId
              const reactionSummary = getReactionSummary(msg.reactions)

              // Who sees the 3-dot menu?
              // - own message: always (delete, react, + pin if admin)
              // - other's message: only if admin (delete, pin) or any member (react)
              const canDelete = (isMe || isAdmin) && !msg.deleted
              const canPin = isAdmin && !msg.deleted
              const canReact = !msg.deleted
              const showMenu = canDelete || canPin || canReact

              return (
                <div
                  key={msg.id}
                  id={`msg-${msg.id}`}
                  ref={(el) => { messageRefs.current[msg.id] = el }}
                  className={`flex gap-3 ${isMe ? "flex-row-reverse" : "flex-row"} group ${isPinned ? "rounded-lg bg-primary/5 px-2 -mx-2" : ""}`}
                >
                  <UserAvatar
                    name={isMe ? "You" : senderName}
                    avatar={isMe ? currentUserAvatar : senderAvatar}
                    size="sm"
                    className="flex-shrink-0"
                  />

                  <div className={`flex flex-col ${isMe ? "items-end" : "items-start"} max-w-[70%] min-w-0`}>
                    <div
                      className={`relative px-4 py-2 rounded-lg ${isMe ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                        } ${showMenu && isMe && !msg.deleted ? "pr-10" : ""}`}
                    >
                      {/* â”€â”€ 3-dot menu button (inside bubble, top-right) â”€â”€ */}
                      {showMenu && (
                        <div
                          className="absolute top-2 right-2 z-50"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="relative">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 bg-background/20 hover:bg-black/20 rounded-full backdrop-blur-sm shadow-sm text-foreground transition-opacity"
                              onClick={(e) => {
                                e.stopPropagation()
                                setReactPanelId(null)
                                setActiveMenuId(activeMenuId === msg.id ? null : msg.id)
                              }}
                            >
                              <MoreVertical className="h-3 w-3" />
                            </Button>

                            {/* â”€â”€ Dropdown (custom div, matching DM exactly) â”€â”€ */}
                            {activeMenuId === msg.id && (
                              <div className="absolute right-0 mt-1 w-36 bg-popover text-popover-foreground shadow-md rounded-md border border-border py-1 z-50 animate-in fade-in zoom-in-95 duration-100">

                                {/* React option */}
                                {canReact && (
                                  <button
                                    className="w-full flex items-center px-3 py-2 text-sm hover:bg-accent transition-colors text-left"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setReactPanelId(reactPanelId === msg.id ? null : msg.id)
                                    }}
                                  >
                                    <Smile className="mr-2 h-4 w-4" />
                                    React
                                  </button>
                                )}

                                {/* Pin / Unpin option */}
                                {canPin && (
                                  <>
                                    {isPinned ? (
                                      /* Already pinned â€” one-click unpin */
                                      <button
                                        className="w-full flex items-center px-3 py-2 text-sm hover:bg-accent transition-colors text-left"
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          handlePin(msg.id)
                                        }}
                                      >
                                        <PinOff className="mr-2 h-4 w-4" />Unpin
                                      </button>
                                    ) : (
                                      /* Not pinned â€” show duration submenu trigger */
                                      <>
                                        <button
                                          className="w-full flex items-center px-3 py-2 text-sm hover:bg-accent transition-colors text-left"
                                          onClick={(e) => {
                                            e.stopPropagation()
                                            setPinnedDurationMenuId(pinnedDurationMenuId === msg.id ? null : msg.id)
                                          }}
                                        >
                                          <Pin className="mr-2 h-4 w-4" />Pin Message â–¸
                                        </button>
                                        {pinnedDurationMenuId === msg.id && (
                                          <div
                                            className="bg-popover border border-border rounded-md shadow-md py-1 mx-1 mb-1"
                                            onClick={(e) => e.stopPropagation()}
                                          >
                                            {([
                                              { label: "Pin for 3 Hours", hours: 3 },
                                              { label: "Pin for 7 Days", hours: 168 },
                                              { label: "Pin for 15 Days", hours: 360 },
                                            ] as const).map(({ label, hours }) => (
                                              <button
                                                key={hours}
                                                className="w-full flex items-center px-4 py-1.5 text-xs hover:bg-accent transition-colors text-left"
                                                onClick={() => handlePin(msg.id, hours)}
                                              >
                                                <Pin className="mr-2 h-3 w-3 text-primary" />{label}
                                              </button>
                                            ))}
                                          </div>
                                        )}
                                      </>
                                    )}
                                  </>
                                )}

                                {/* Delete option */}
                                {canDelete && (
                                  <button
                                    className="w-full flex items-center px-3 py-2 text-sm text-red-500 hover:bg-accent hover:text-red-600 transition-colors text-left"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setActiveMenuId(null)
                                      setConfirmDeleteId(msg.id)
                                    }}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </button>
                                )}
                              </div>
                            )}

                            {/* â”€â”€ Quick emoji panel (below dropdown) â”€â”€ */}
                            {reactPanelId === msg.id && (
                              <div
                                className="absolute right-0 mt-1 bg-popover border border-border rounded-xl shadow-lg p-2 flex gap-1 z-50 animate-in fade-in zoom-in-95 duration-100"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {REACTION_EMOJIS.map((emoji) => (
                                  <button
                                    key={emoji}
                                    className="text-lg hover:scale-125 transition-transform p-1 rounded-lg hover:bg-muted"
                                    onClick={() => handleReact(msg.id, emoji)}
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Attachment */}
                      {!msg.deleted && msg.attachment && (
                        <div className="mb-2">
                          {msg.attachment.type.startsWith("image/") ? (
                            <div className="rounded-lg overflow-hidden mb-1">
                              <a href={msg.attachment.url} target="_blank" rel="noopener noreferrer"
                                className="block hover:opacity-90 transition-opacity">
                                <img src={msg.attachment.url} alt={msg.attachment.name}
                                  className="max-w-full h-auto max-h-[200px] object-cover rounded" />
                              </a>
                            </div>
                          ) : (
                            <a href={msg.attachment.url} target="_blank" rel="noopener noreferrer"
                              className="bg-secondary/50 p-2 rounded-lg flex items-center gap-2">
                              <FileText className="w-4 h-4" />
                              <span className="text-xs truncate max-w-[150px]">{msg.attachment.name}</span>
                              <span className="text-xs text-muted-foreground ml-auto">
                                <ImageIcon className="w-4 h-4" />
                              </span>
                            </a>
                          )}
                        </div>
                      )}

                      {/* Sender name (others only) */}
                      {!isMe && (
                        <p className="text-[10px] text-muted-foreground mb-1">{senderName}</p>
                      )}

                      {/* Message text or deleted placeholder */}
                      {msg.deleted ? (
                        <p className="text-xs italic text-muted-foreground">This message was deleted</p>
                      ) : (
                        <p className="text-sm" style={{ wordBreak: "break-word", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{msg.text}</p>
                      )}
                    </div>

                    {/* Reaction badges */}
                    {reactionSummary.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {reactionSummary.map(({ emoji, count, isMine: mine }) => (
                          <button
                            key={emoji}
                            onClick={() => handleReact(msg.id, emoji)}
                            className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors ${mine
                              ? "bg-primary/15 border-primary/40 text-primary"
                              : "bg-muted/60 border-border hover:border-primary/40"
                              }`}
                          >
                            <span>{emoji}</span>
                            <span className="font-medium">{count}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* â”€â”€ Input area â”€â”€ */}
      <div className="p-4 border-t border-border bg-card flex-shrink-0">
        {selectedFile && (
          <div className="mb-2 p-2 bg-secondary/30 border border-border rounded-lg flex items-center gap-3">
            {selectedFile.type.startsWith("image/") ? (
              <div className="h-10 w-10 relative rounded overflow-hidden flex-shrink-0">
                <img src={URL.createObjectURL(selectedFile)} alt="Preview" className="h-full w-full object-cover" />
              </div>
            ) : (
              <div className="h-10 w-10 bg-muted flex items-center justify-center rounded flex-shrink-0">
                <FileText className="h-5 w-5 text-muted-foreground" />
              </div>
            )}
            <div className="flex flex-col flex-1 min-w-0">
              <span className="text-sm font-medium truncate">{selectedFile.name}</span>
              <span className="text-xs text-muted-foreground">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</span>
            </div>
            <button
              onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = "" }}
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
            ref={inputRef}
            placeholder="Type a message..."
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

          {/* Emoji picker button â€” identical to DM */}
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
                <div className="fixed inset-0 z-[-1]" onClick={() => setShowEmojiPicker(false)} />
                <EmojiPicker
                  theme={Theme.AUTO}
                  width={320}
                  height={400}
                  onEmojiClick={(data: EmojiClickData) => {
                    const input = inputRef.current
                    if (input) {
                      const start = input.selectionStart || 0
                      const end = input.selectionEnd || 0
                      const newText = messageText.substring(0, start) + data.emoji + messageText.substring(end)
                      setMessageText(newText)
                      setTimeout(() => {
                        input.selectionStart = input.selectionEnd = start + data.emoji.length
                        input.focus()
                      }, 0)
                    } else {
                      setMessageText((prev) => prev + data.emoji)
                    }
                  }}
                />
              </div>
            )}
          </div>

          <Button
            onClick={handleSend}
            disabled={sending || (!messageText.trim() && !selectedFile)}
            className="flex-shrink-0 bg-primary hover:bg-primary/90"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* â”€â”€ Confirm Delete â”€â”€ */}
      <AlertDialog open={!!confirmDeleteId} onOpenChange={(o) => { if (!o) setConfirmDeleteId(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Message</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this message? It will be replaced with "This message was deleted".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={confirmDeleteMessage}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
