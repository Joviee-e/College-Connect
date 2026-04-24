import { API_BASE_URL } from "@/lib/api"
// lib/webrtc-signaling.ts

import { io, Socket } from "socket.io-client"

export type Unsubscribe = () => void

export interface SDPOffer {
  type: "offer"
  sdp: string
}

export interface SDPAnswer {
  type: "answer"
  sdp: string
}

export interface ICECandidate {
  candidate: string
  sdpMLineIndex?: number | null
  sdpMid?: string | null
}

export interface SignalingMessage {
  from: string
  to?: string
  type: "offer" | "answer" | "candidate"
  data: SDPOffer | SDPAnswer | ICECandidate
  timestamp: number
}

interface SignalEnvelope extends SignalingMessage {
  callType: "group" | "private"
  roomId: string
}

interface SessionMeta {
  key: string
  callType: "group" | "private"
  roomId: string
  userId: string
}

interface JoinAckPayload {
  ok?: boolean
  error?: string
  peers?: string[]
}

interface SessionCallbacks {
  onPeerJoined?: (peerId: string) => void
  onPeerLeft?: (peerId: string) => void
}

interface ParticipantsEnvelope {
  callType?: string
  roomId?: string
  users?: unknown[]
}

export class WebRTCSignalingService {
  private socket: Socket | null = null
  private connectPromise: Promise<Socket> | null = null
  private unsubscribers: Map<string, Unsubscribe> = new Map()
  private sessions: Map<string, SessionMeta> = new Map()

  private getSocketEndpoint(): string {
    const configured = (process.env.NEXT_PUBLIC_SIGNALING_URL || API_BASE_URL || "").trim()
    if (!configured) {
      return API_BASE_URL
    }

    if (typeof window === "undefined") {
      return configured
    }

    const isHttpsPage = window.location.protocol === "https:"
    if (!isHttpsPage) {
      return configured
    }

    try {
      const parsed = new URL(configured, window.location.origin)
      const isLocalHost =
        parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1" ||
        parsed.hostname === "::1"

      if (!isLocalHost && parsed.protocol === "http:") {
        parsed.protocol = "https:"
      }

      return parsed.toString().replace(/\/$/, "")
    } catch {
      return configured
    }
  }

  private async ensureSocket(): Promise<Socket> {
    if (this.socket?.connected) {
      return this.socket
    }

    if (this.connectPromise) {
      return this.connectPromise
    }

    const endpoint = this.getSocketEndpoint()
    const socketPath = (process.env.NEXT_PUBLIC_SOCKET_PATH || "/socket.io").trim() || "/socket.io"
    const withCredentials = (process.env.NEXT_PUBLIC_SOCKET_WITH_CREDENTIALS || "").toLowerCase() === "true"

    this.connectPromise = new Promise<Socket>((resolve, reject) => {
      const socket = io(endpoint, {
        path: socketPath,
        transports: ["websocket", "polling"],
        withCredentials,
        reconnection: true,
        reconnectionAttempts: 20,
        reconnectionDelay: 500,
      })

      const onConnect = () => {
        console.info("[Signaling] Connected", { endpoint, path: socketPath, sid: socket.id })
        socket.off("connect_error", onError)
        this.socket = socket
        this.installReconnectJoin(socket)
        resolve(socket)
      }

      const onError = (error: unknown) => {
        console.error("[Signaling] connect_error", { endpoint, path: socketPath, error })
        socket.off("connect", onConnect)
        reject(error)
      }

      socket.once("connect", onConnect)
      socket.once("connect_error", onError)
    })

    try {
      return await this.connectPromise
    } finally {
      this.connectPromise = null
    }
  }

  private installReconnectJoin(socket: Socket): void {
    socket.off("connect", this.rejoinAllSessions)
    socket.on("connect", this.rejoinAllSessions)
  }

  private rejoinAllSessions = (): void => {
    if (!this.socket) return
    this.sessions.forEach((session) => {
      this.socket?.emit("vc:join", {
        callType: session.callType,
        roomId: session.roomId,
        userId: session.userId,
      })
    })
  }

  private createSignalHandler(
    callType: "group" | "private",
    roomId: string,
    userId: string,
    onOffer: (data: SignalingMessage) => void,
    onAnswer: (data: SignalingMessage) => void,
    onCandidate: (data: SignalingMessage) => void
  ) {
    return (message: SignalEnvelope) => {
      if (!message) return
      if (message.callType !== callType || message.roomId !== roomId) return
      if (message.from === userId) return
      if (message.to && message.to !== userId) return

      if (message.type === "offer") onOffer(message)
      else if (message.type === "answer") onAnswer(message)
      else if (message.type === "candidate") onCandidate(message)
    }
  }

  private createPeerEventHandler(
    callType: "group" | "private",
    roomId: string,
    userId: string,
    type: "vc:peer-joined" | "vc:peer-left" | "vc:user-joined" | "vc:user-left",
    callback?: (peerId: string) => void
  ) {
    return (message: { callType?: string; roomId?: string; userId?: string }) => {
      if (!callback || !message) return
      if (message.callType !== callType || message.roomId !== roomId) return
      const peerId = (message.userId || "").trim()
      if (!peerId || peerId === userId) return
      console.debug(`[Signaling] ${type}`, { callType, roomId, peerId })
      callback(peerId)
    }
  }

  private createLegacyExistingUsersHandler(
    callType: "group" | "private",
    roomId: string,
    onPeerJoined?: (peerId: string) => void
  ) {
    return (payload: unknown) => {
      if (!onPeerJoined || !payload) return

      // Handles:
      // - existing-users: string[]
      // - vc:existing-users: { callType, roomId, users: string[] }
      if (Array.isArray(payload)) {
        payload
          .map((value) => String(value || "").trim())
          .filter(Boolean)
          .forEach((peerId) => onPeerJoined(peerId))
        return
      }

      if (typeof payload !== "object") return
      const message = payload as { callType?: string; roomId?: string; users?: unknown[] }
      if (message.callType && message.callType !== callType) return
      if (message.roomId && message.roomId !== roomId) return
      if (!Array.isArray(message.users)) return

      message.users
        .map((value) => String(value || "").trim())
        .filter(Boolean)
        .forEach((peerId) => onPeerJoined(peerId))
    }
  }

  private async subscribeToSession(
    key: string,
    callType: "group" | "private",
    roomId: string,
    userId: string,
    onOffer: (data: SignalingMessage) => void,
    onAnswer: (data: SignalingMessage) => void,
    onCandidate: (data: SignalingMessage) => void,
    callbacks?: SessionCallbacks
  ): Promise<Unsubscribe> {
    this.unsubscribe(key)

    const socket = await this.ensureSocket()
    const signalHandler = this.createSignalHandler(
      callType,
      roomId,
      userId,
      onOffer,
      onAnswer,
      onCandidate
    )
    const peerJoinedHandler = this.createPeerEventHandler(
      callType,
      roomId,
      userId,
      "vc:peer-joined",
      callbacks?.onPeerJoined
    )
    const peerLeftHandler = this.createPeerEventHandler(
      callType,
      roomId,
      userId,
      "vc:peer-left",
      callbacks?.onPeerLeft
    )
    const existingUsersHandler = this.createLegacyExistingUsersHandler(
      callType,
      roomId,
      callbacks?.onPeerJoined
    )
    const userJoinedHandler = this.createPeerEventHandler(
      callType,
      roomId,
      userId,
      "vc:user-joined",
      callbacks?.onPeerJoined
    )
    const userLeftHandler = this.createPeerEventHandler(
      callType,
      roomId,
      userId,
      "vc:user-left",
      callbacks?.onPeerLeft
    )
    const legacyUserJoinedHandler = (peerId: string) => {
      const normalized = (peerId || "").trim()
      if (!normalized || normalized === userId) return
      callbacks?.onPeerJoined?.(normalized)
    }
    const legacyUserLeftHandler = (peerId: string) => {
      const normalized = (peerId || "").trim()
      if (!normalized || normalized === userId) return
      callbacks?.onPeerLeft?.(normalized)
    }

    socket.on("vc:signal", signalHandler)
    socket.on("vc:peer-joined", peerJoinedHandler)
    socket.on("vc:peer-left", peerLeftHandler)
    socket.on("vc:existing-users", existingUsersHandler)
    socket.on("existing-users", existingUsersHandler)
    socket.on("vc:user-joined", userJoinedHandler)
    socket.on("vc:user-left", userLeftHandler)
    socket.on("user-joined", legacyUserJoinedHandler)
    socket.on("user-left", legacyUserLeftHandler)

    const joinAck = await new Promise<JoinAckPayload>((resolve) => {
      socket.emit("vc:join", { callType, roomId, userId }, (response?: JoinAckPayload) => {
        resolve(response || {})
      })
    })

    if (joinAck.ok === false) {
      socket.off("vc:signal", signalHandler)
      socket.off("vc:peer-joined", peerJoinedHandler)
      socket.off("vc:peer-left", peerLeftHandler)
      socket.off("vc:existing-users", existingUsersHandler)
      socket.off("existing-users", existingUsersHandler)
      socket.off("vc:user-joined", userJoinedHandler)
      socket.off("vc:user-left", userLeftHandler)
      socket.off("user-joined", legacyUserJoinedHandler)
      socket.off("user-left", legacyUserLeftHandler)
      throw new Error(joinAck.error || "Failed to join signaling room")
    }

    ;(joinAck.peers || []).forEach((peerId) => callbacks?.onPeerJoined?.(peerId))
    this.sessions.set(key, { key, callType, roomId, userId })

    const unsubscribe: Unsubscribe = () => {
      if (!this.socket) return
      this.socket.off("vc:signal", signalHandler)
      this.socket.off("vc:peer-joined", peerJoinedHandler)
      this.socket.off("vc:peer-left", peerLeftHandler)
      this.socket.off("vc:existing-users", existingUsersHandler)
      this.socket.off("existing-users", existingUsersHandler)
      this.socket.off("vc:user-joined", userJoinedHandler)
      this.socket.off("vc:user-left", userLeftHandler)
      this.socket.off("user-joined", legacyUserJoinedHandler)
      this.socket.off("user-left", legacyUserLeftHandler)
      this.socket.emit("vc:leave", { callType, roomId, userId })
      this.sessions.delete(key)
      this.unsubscribers.delete(key)
    }

    this.unsubscribers.set(key, unsubscribe)
    return unsubscribe
  }

  // Setup listener for group call signaling
  async listenToGroupSignaling(
    groupId: string,
    userId: string,
    onOffer: (data: SignalingMessage) => void,
    onAnswer: (data: SignalingMessage) => void,
    onCandidate: (data: SignalingMessage) => void,
    callbacks?: SessionCallbacks
  ): Promise<Unsubscribe> {
    return this.subscribeToSession(
      `group-${groupId}`,
      "group",
      groupId,
      userId,
      onOffer,
      onAnswer,
      onCandidate,
      callbacks
    )
  }

  // Send offer in group call
  async sendGroupOffer(groupId: string, userId: string, sdp: string, to?: string): Promise<void> {
    const socket = await this.ensureSocket()
    socket.emit("vc:signal", {
      callType: "group",
      roomId: groupId,
      from: userId,
      to,
      type: "offer",
      data: { type: "offer" as const, sdp },
      timestamp: Date.now(),
    })
  }

  // Send answer in group call
  async sendGroupAnswer(groupId: string, userId: string, sdp: string, to?: string): Promise<void> {
    const socket = await this.ensureSocket()
    socket.emit("vc:signal", {
      callType: "group",
      roomId: groupId,
      from: userId,
      to,
      type: "answer",
      data: { type: "answer" as const, sdp },
      timestamp: Date.now(),
    })
  }

  // Send ICE candidate in group call
  async sendGroupCandidate(
    groupId: string,
    userId: string,
    candidate: string,
    sdpMLineIndex?: number | null,
    sdpMid?: string | null,
    to?: string
  ): Promise<void> {
    const socket = await this.ensureSocket()
    socket.emit("vc:signal", {
      callType: "group",
      roomId: groupId,
      from: userId,
      to,
      type: "candidate",
      data: { candidate, sdpMLineIndex, sdpMid },
      timestamp: Date.now(),
    })
  }

  // Setup listener for private call signaling
  async listenToPrivateSignaling(
    callId: string,
    userId: string,
    onOffer: (data: SignalingMessage) => void,
    onAnswer: (data: SignalingMessage) => void,
    onCandidate: (data: SignalingMessage) => void,
    callbacks?: SessionCallbacks
  ): Promise<Unsubscribe> {
    return this.subscribeToSession(
      `private-${callId}`,
      "private",
      callId,
      userId,
      onOffer,
      onAnswer,
      onCandidate,
      callbacks
    )
  }

  // Send offer in private call
  async sendPrivateOffer(callId: string, userId: string, sdp: string): Promise<void> {
    const socket = await this.ensureSocket()
    socket.emit("vc:signal", {
      callType: "private",
      roomId: callId,
      from: userId,
      type: "offer",
      data: { type: "offer" as const, sdp },
      timestamp: Date.now(),
    })
  }

  // Send answer in private call
  async sendPrivateAnswer(callId: string, userId: string, sdp: string): Promise<void> {
    const socket = await this.ensureSocket()
    socket.emit("vc:signal", {
      callType: "private",
      roomId: callId,
      from: userId,
      type: "answer",
      data: { type: "answer" as const, sdp },
      timestamp: Date.now(),
    })
  }

  // Send ICE candidate in private call
  async sendPrivateCandidate(
    callId: string,
    userId: string,
    candidate: string,
    sdpMLineIndex?: number | null,
    sdpMid?: string | null
  ): Promise<void> {
    const socket = await this.ensureSocket()
    socket.emit("vc:signal", {
      callType: "private",
      roomId: callId,
      from: userId,
      type: "candidate",
      data: { candidate, sdpMLineIndex, sdpMid },
      timestamp: Date.now(),
    })
  }

  // Cleanup listeners
  unsubscribeAll(): void {
    this.unsubscribers.forEach((unsubscribe) => unsubscribe())
    this.unsubscribers.clear()
    this.sessions.clear()
    if (this.socket) {
      this.socket.off("connect", this.rejoinAllSessions)
      this.socket.disconnect()
      this.socket = null
    }
  }

  unsubscribe(key: string): void {
    const unsubscribe = this.unsubscribers.get(key)
    if (unsubscribe) {
      unsubscribe()
    }
  }

  async watchGroupParticipants(
    groupId: string,
    onParticipants: (userIds: string[]) => void
  ): Promise<Unsubscribe> {
    const key = `watch-group-${groupId}`
    this.unsubscribe(key)

    const socket = await this.ensureSocket()
    const handler = (message: ParticipantsEnvelope) => {
      if (!message || message.callType !== "group" || message.roomId !== groupId) return
      const users = Array.isArray(message.users)
        ? message.users.map((u) => String(u || "").trim()).filter(Boolean)
        : []
      onParticipants(users)
    }

    socket.on("vc:participants", handler)
    socket.emit("vc:watch", { callType: "group", roomId: groupId })

    const unsubscribe: Unsubscribe = () => {
      if (!this.socket) return
      this.socket.off("vc:participants", handler)
      this.socket.emit("vc:unwatch", { callType: "group", roomId: groupId })
      this.unsubscribers.delete(key)
    }

    this.unsubscribers.set(key, unsubscribe)
    return unsubscribe
  }
}

export const signalingService = new WebRTCSignalingService()
