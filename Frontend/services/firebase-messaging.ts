"use client"
import { API_BASE_URL } from "@/lib/api"

/**
 * Firebase Messaging Service
 * Uses Firebase only for auth + web push setup.
 * Conversations/messages/presence are backend-driven.
 */

import { auth, app } from "@/services/firebase"
import { v4 as uuidv4 } from "uuid"
import { getChatHistory } from "@/services/messaging-api"

/* ==================== SAFE MESSAGING INIT ==================== */

let messaging: any = null

const initMessaging = async () => {
  if (typeof window === "undefined") return null
  if (messaging) return messaging

  const { getMessaging, isSupported } = await import("firebase/messaging")

  const supported = await isSupported()
  if (!supported) {
    console.warn("Firebase Messaging not supported in this browser")
    return null
  }

  messaging = getMessaging(app)
  return messaging
}

const getAuthToken = async (): Promise<string | null> => {
  const currentUser = auth.currentUser
  if (!currentUser) return null
  try {
    return await currentUser.getIdToken()
  } catch {
    return null
  }
}

/* ==================== TYPES ==================== */

type TimestampLike = string | number | Date | { seconds?: number; nanoseconds?: number } | null

export interface ChatMessage {
  id: string
  conversationId: string
  senderId: string
  receiverId: string
  text: string
  status: "sent" | "delivered" | "seen"
  clientMessageId: string
  createdAt: TimestampLike
  isDeleted?: boolean
  attachment?: {
    name: string
    type: string
    data?: string
    url?: string
  }
}

export interface Conversation {
  id: string
  participants: string[]
  lastMessage: string | null
  lastMessageTime: TimestampLike
  createdAt: TimestampLike
  updatedAt: TimestampLike
  otherParticipantId?: string
  otherUserPresence?: "online" | "offline"
}

export interface UserPresence {
  uid?: string
  status: "online" | "offline"
  lastSeen: string
  state: "online" | "offline"
  lastChanged: string
}

/* ==================== MESSAGING ==================== */

export const sendMessage = async (
  receiverId: string,
  text: string,
  attachment?: { name: string; type: string; data?: string; url?: string },
  clientMessageId?: string
): Promise<ChatMessage> => {
  const currentUser = auth.currentUser
  if (!currentUser) throw new Error("User not authenticated")

  const token = await currentUser.getIdToken()
  const resolvedClientMessageId = clientMessageId || uuidv4()

  const response = await fetch(`${API_BASE_URL}/api/messaging/send`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ receiverId, text, clientMessageId: resolvedClientMessageId, attachment }),
  })

  if (!response.ok) {
    throw new Error(`Failed to send message: ${response.statusText}`)
  }

  return (await response.json()) as ChatMessage
}

export const subscribeToMessages = (
  conversationId: string,
  onUpdate: (messages: ChatMessage[]) => void,
  onError?: (error: Error) => void
): (() => void) => {
  let stopped = false
  let timer: ReturnType<typeof setInterval> | null = null

  const normalizeTime = (value: any): number => {
    if (!value) return 0
    if (typeof value?.seconds === "number") return value.seconds * 1000
    const parsed = Date.parse(String(value))
    return Number.isNaN(parsed) ? 0 : parsed
  }

  const fetchMessages = async () => {
    try {
      const response = await getChatHistory(conversationId, 100)
      const messages = (response?.messages || []) as ChatMessage[]

      messages.sort((a, b) => normalizeTime(a.createdAt) - normalizeTime(b.createdAt))

      const seen = new Set<string>()
      const deduped = messages.filter((m) => {
        const key = m.clientMessageId || m.id
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })

      if (!stopped) onUpdate(deduped)
    } catch (error: any) {
      if (!stopped) onError?.(error instanceof Error ? error : new Error("Failed to fetch messages"))
    }
  }

  fetchMessages()
  timer = setInterval(fetchMessages, 2000)

  return () => {
    stopped = true
    if (timer) clearInterval(timer)
  }
}

export const subscribeToConversations = (
  userId: string,
  onUpdate: (conversations: any[]) => void,
  onError?: (error: Error) => void
): (() => void) => {
  let stopped = false
  let timer: ReturnType<typeof setInterval> | null = null

  const fetchConversations = async () => {
    try {
      const token = await getAuthToken()
      if (!token) {
        if (!stopped) onUpdate([])
        return
      }

      const response = await fetch(`${API_BASE_URL}/api/messaging/conversations`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.ok) throw new Error(`Failed to load conversations: ${response.status}`)

      const data = (await response.json()) as any[]
      const normalized = (data || []).map((conversation) => {
        const participants = Array.isArray(conversation?.participants) ? conversation.participants : []
        const otherParticipantId =
          conversation?.otherParticipantId || participants.find((p: string) => p !== userId)

        return {
          ...conversation,
          participants,
          otherParticipantId,
        }
      })

      if (!stopped) onUpdate(normalized)
    } catch (error: any) {
      if (!stopped) {
        onError?.(error instanceof Error ? error : new Error("Failed to fetch conversations"))
      }
    }
  }

  fetchConversations()
  timer = setInterval(fetchConversations, 3000)

  return () => {
    stopped = true
    if (timer) clearInterval(timer)
  }
}

/* ==================== PRESENCE ==================== */

const offlinePresence = (uid?: string): UserPresence => {
  const ts = new Date(0).toISOString()
  return {
    uid,
    status: "offline",
    state: "offline",
    lastSeen: ts,
    lastChanged: ts,
  }
}

const normalizePresence = (uid: string, raw: any): UserPresence => {
  const fallback = offlinePresence(uid)
  if (!raw || typeof raw !== "object") return fallback

  const isOnline = raw.state === "online" || raw.status === "online"
  const ts = raw.lastSeen || raw.lastChanged || fallback.lastSeen

  return {
    uid,
    status: isOnline ? "online" : "offline",
    state: isOnline ? "online" : "offline",
    lastSeen: ts,
    lastChanged: ts,
  }
}

export const setupPresence = (_userId: string): (() => void) => {
  // Presence is backend-managed after Firestore/RTDB removal.
  return () => {}
}

export const subscribeToUserPresence = (
  userId: string,
  onUpdate: (presence: UserPresence | null) => void,
  onError?: (error: Error) => void
): (() => void) => {
  let stopped = false
  let timer: ReturnType<typeof setInterval> | null = null

  const fetchPresence = async () => {
    try {
      const token = await getAuthToken()
      if (!token) {
        if (!stopped) onUpdate(offlinePresence(userId))
        return
      }

      const response = await fetch(`${API_BASE_URL}/api/user/${userId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.ok) {
        if (!stopped) onUpdate(offlinePresence(userId))
        return
      }

      const raw = await response.json()
      if (!stopped) onUpdate(normalizePresence(userId, raw))
    } catch (error: any) {
      if (!stopped) {
        onError?.(error instanceof Error ? error : new Error("Failed to fetch user presence"))
      }
    }
  }

  fetchPresence()
  timer = setInterval(fetchPresence, 5000)

  return () => {
    stopped = true
    if (timer) clearInterval(timer)
  }
}

export const subscribeToMultiplePresence = (
  userIds: string[],
  onUpdate: (presenceMap: Record<string, any>) => void,
  onError?: (error: Error) => void
): (() => void) => {
  let stopped = false
  let timer: ReturnType<typeof setInterval> | null = null

  const fetchAll = async () => {
    try {
      const token = await getAuthToken()
      if (!token) {
        if (!stopped) {
          const map: Record<string, UserPresence> = {}
          userIds.forEach((id) => {
            map[id] = offlinePresence(id)
          })
          onUpdate(map)
        }
        return
      }

      const entries = await Promise.all(
        userIds.map(async (id) => {
          try {
            const response = await fetch(`${API_BASE_URL}/api/user/${id}`, {
              headers: { Authorization: `Bearer ${token}` },
            })
            if (!response.ok) return [id, offlinePresence(id)] as const
            const raw = await response.json()
            return [id, normalizePresence(id, raw)] as const
          } catch {
            return [id, offlinePresence(id)] as const
          }
        })
      )

      if (!stopped) {
        const map: Record<string, UserPresence> = {}
        entries.forEach(([id, presence]) => {
          map[id] = presence
        })
        onUpdate(map)
      }
    } catch (error: any) {
      if (!stopped) {
        onError?.(error instanceof Error ? error : new Error("Failed to fetch user presence"))
      }
    }
  }

  fetchAll()
  timer = setInterval(fetchAll, 5000)

  return () => {
    stopped = true
    if (timer) clearInterval(timer)
  }
}

/* ==================== PUSH NOTIFICATIONS ==================== */

export const registerFCMToken = async (): Promise<string | null> => {
  const msg = await initMessaging()
  if (!msg) return null

  const permission = await Notification.requestPermission()
  if (permission !== "granted") return null

  const { getToken } = await import("firebase/messaging")

  const token = await getToken(messaging, {
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
  })

  if (!token) return null

  await fetch("/api/messaging/fcm-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, platform: "web" }),
  })

  return token
}

export const setupFCMListener = (onReceive: (payload: any) => void): (() => void) => {
  let unsubscribe: () => void = () => {}

  ;(async () => {
    const msg = await initMessaging()
    if (!msg) return

    const { onMessage } = await import("firebase/messaging")

    unsubscribe = onMessage(msg, (payload) => {
      onReceive({
        title: payload.notification?.title,
        body: payload.notification?.body,
        data: payload.data,
      })
    })
  })()

  return () => {
    unsubscribe()
  }
}
