"use client"
// hooks/useWebRTC.ts


import { useRef, useState, useCallback } from "react"

export interface RemotePeer {
  userId: string
  stream: MediaStream
}

export interface UseWebRTCConfig {
  iceServers?: RTCIceServer[]
  onRemotePeerAdded?: (peer: RemotePeer) => void
  onRemotePeerRemoved?: (userId: string) => void
  onConnectionStateChange?: (state: RTCPeerConnectionState) => void
  isPolitePeer?: (peerId: string) => boolean
  shouldCreateOffer?: (peerId: string) => boolean
  onNegotiationNeeded?: (peerId: string, offer: RTCSessionDescriptionInit) => Promise<void>
  onIceCandidate?: (peerId: string, candidate: RTCIceCandidateInit) => Promise<void>
  onError?: (error: Error) => void
}

export function useWebRTC(config: UseWebRTCConfig = {}) {
  const forceRelay = process.env.NEXT_PUBLIC_WEBRTC_FORCE_RELAY === "true"
  const defaultIceServers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    {
      urls: "turn:openrelay.metered.ca:80",
      username: "openrelayproject",
      credential: "openrelayproject",
    },
    {
      urls: "turn:openrelay.metered.ca:443",
      username: "openrelayproject",
      credential: "openrelayproject",
    },
    {
      urls: "turns:openrelay.metered.ca:443?transport=tcp",
      username: "openrelayproject",
      credential: "openrelayproject",
    },
  ]
  const envIceServersRaw = (process.env.NEXT_PUBLIC_WEBRTC_ICE_SERVERS || "").trim()
  const envIceServers = (() => {
    if (!envIceServersRaw) return null
    try {
      const parsed = JSON.parse(envIceServersRaw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as RTCIceServer[]
      }
    } catch (err) {
      console.warn("[WebRTC] Failed to parse NEXT_PUBLIC_WEBRTC_ICE_SERVERS, using defaults", err)
    }
    return null
  })()
  const {
    iceServers = envIceServers || defaultIceServers,
    onRemotePeerAdded,
    onRemotePeerRemoved,
    onConnectionStateChange,
    isPolitePeer,
    shouldCreateOffer,
    onNegotiationNeeded,
    onIceCandidate,
    onError,
  } = config

  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [remotePeers, setRemotePeers] = useState<Map<string, RemotePeer>>(new Map())
  const [isAudioEnabled, setIsAudioEnabled] = useState(false)
  const [isVideoEnabled, setIsVideoEnabled] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map())
  const dataChannelsRef = useRef<Map<string, RTCDataChannel>>(new Map())
  const iceCandidateHandlersRef = useRef<
    Map<string, (candidate: RTCIceCandidateInit) => Promise<void>>
  >(new Map())
  const makingOfferRef = useRef<Map<string, boolean>>(new Map())
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map())
  const pendingIceCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map())
  const iceRestartAttemptsRef = useRef<Map<string, number>>(new Map())
  const iceRestartInFlightRef = useRef<Map<string, boolean>>(new Map())
  const localStreamRef = useRef<MediaStream | null>(null)
  const localStreamInitPromiseRef = useRef<Promise<MediaStream> | null>(null)
  const isInitializedRef = useRef(false)

  const flushPendingIceCandidates = useCallback(async (peerId: string, peerConnection: RTCPeerConnection) => {
    const pending = pendingIceCandidatesRef.current.get(peerId)
    if (!pending?.length) return

    console.log(`[WebRTC] Flushing ${pending.length} queued ICE candidates for ${peerId}`)
    for (const candidate of pending) {
      try {
        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate))
      } catch (err) {
        console.debug(`[WebRTC] Failed queued ICE candidate for ${peerId}:`, err)
      }
    }
    pendingIceCandidatesRef.current.delete(peerId)
  }, [])

  const getOrCreateLocalStream = useCallback(() => {
    if (!localStreamRef.current) {
      const stream = new MediaStream()
      localStreamRef.current = stream
      setLocalStream(stream)
    }
    return localStreamRef.current
  }, [])

  const refreshMediaFlags = useCallback(() => {
    const stream = localStreamRef.current
    const hasLiveAudio = Boolean(
      stream?.getAudioTracks().some((track) => track.readyState === "live" && track.enabled)
    )
    const hasLiveVideo = Boolean(
      stream?.getVideoTracks().some((track) => track.readyState === "live" && track.enabled)
    )
    setIsAudioEnabled(hasLiveAudio)
    setIsVideoEnabled(hasLiveVideo)
  }, [])

  const ensureLocalTracksOnPeerConnection = useCallback((peerConnection: RTCPeerConnection) => {
    const stream = localStreamRef.current
    if (!stream) return

    stream.getTracks().forEach((track) => {
      const alreadySending = peerConnection
        .getSenders()
        .some((sender) => sender.track?.kind === track.kind)

      if (!alreadySending) {
        try {
          console.log(`[WebRTC] Attaching local ${track.kind} track to peer connection`)
          peerConnection.addTrack(track, stream)
        } catch (err) {
          console.warn(`[WebRTC] Failed attaching ${track.kind} track to peer connection:`, err)
        }
      }
    })
  }, [])

  const setTrackEnabled = useCallback((kind: "audio" | "video", enabled: boolean) => {
    const stream = localStreamRef.current
    if (!stream) return

    stream.getTracks().forEach((track) => {
      if (track.kind !== kind) return
      track.enabled = enabled
    })
  }, [])

  const tryIceRestart = useCallback(
    async (peerId: string, peerConnection: RTCPeerConnection) => {
      if (!onNegotiationNeeded) return
      if (shouldCreateOffer && !shouldCreateOffer(peerId)) return
      if (peerConnection.signalingState !== "stable") return
      if (!peerConnection.remoteDescription) return
      if (iceRestartInFlightRef.current.get(peerId)) return

      const attempts = iceRestartAttemptsRef.current.get(peerId) || 0
      if (attempts >= 2) {
        console.warn(`[WebRTC] ICE restart limit reached for ${peerId}`)
        return
      }

      try {
        iceRestartInFlightRef.current.set(peerId, true)
        iceRestartAttemptsRef.current.set(peerId, attempts + 1)
        console.log(`[WebRTC] Attempting ICE restart for ${peerId} (attempt ${attempts + 1})`)
        const restartOffer = await peerConnection.createOffer({ iceRestart: true })
        await peerConnection.setLocalDescription(restartOffer)
        if (peerConnection.localDescription) {
          await onNegotiationNeeded(peerId, peerConnection.localDescription)
        }
      } catch (err) {
        console.warn(`[WebRTC] ICE restart failed for ${peerId}:`, err)
      } finally {
        iceRestartInFlightRef.current.set(peerId, false)
      }
    },
    [onNegotiationNeeded, shouldCreateOffer]
  )

  const triggerRenegotiationForPeer = useCallback(
    async (peerId: string, pc: RTCPeerConnection) => {
      if (!onNegotiationNeeded) return
      if (shouldCreateOffer && !shouldCreateOffer(peerId)) return
      if (makingOfferRef.current.get(peerId)) return
      if (pc.signalingState !== "stable") return

      console.log(`[FIX] Triggering renegotiation for ${peerId}`)
      try {
        makingOfferRef.current.set(peerId, true)
        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        console.log("[FIX] Tracks after attach:", pc.getSenders())
        await onNegotiationNeeded(peerId, offer)
      } catch (err) {
        console.warn(`[FIX] Renegotiation failed for ${peerId}`, err)
      } finally {
        makingOfferRef.current.set(peerId, false)
      }
    },
    [onNegotiationNeeded, shouldCreateOffer]
  )

  // Initialize local media stream
  const initializeLocalStream = useCallback(async (audio = true, video = true) => {
    console.log("[WebRTC] initializeLocalStream called", {
      audio,
      video,
      hasExistingStream: Boolean(localStreamRef.current),
      alreadyInitialized: isInitializedRef.current,
    })

    if (!audio && !video) {
      const emptyStream = getOrCreateLocalStream()
      isInitializedRef.current = true
      refreshMediaFlags()
      return emptyStream
    }

    if (localStreamInitPromiseRef.current) {
      console.log("[WebRTC] Waiting for in-flight local stream initialization")
      return localStreamInitPromiseRef.current
    }

    localStreamInitPromiseRef.current = (async () => {
      try {
        const stream = getOrCreateLocalStream()
        const hasAudioTrack = stream.getAudioTracks().some((track) => track.readyState === "live")
        const hasVideoTrack = stream.getVideoTracks().some((track) => track.readyState === "live")
        const needAudio = audio && !hasAudioTrack
        const needVideo = video && !hasVideoTrack

        if (!needAudio && !needVideo) {
          console.log("[WebRTC] Reusing existing local stream")
          isInitializedRef.current = true
          refreshMediaFlags()
          return stream
        }

        const captureStream = await navigator.mediaDevices.getUserMedia({
          audio: needAudio,
          video: needVideo ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
        })
        console.log("Local stream:", captureStream)
        console.log("Tracks:", captureStream.getTracks())

        for (const track of captureStream.getTracks()) {
          track.onended = () => {
            console.log(`[WebRTC] Local ${track.kind} track ended`)
            refreshMediaFlags()
          }
          stream.addTrack(track)
          for (const [peerId, pc] of peerConnectionsRef.current.entries()) {
            console.log(`[FIX] Attaching ${track.kind} track to ${peerId}`)
            try {
              pc.addTrack(track, stream)
              console.log("[FIX] Tracks after attach:", pc.getSenders())
              await triggerRenegotiationForPeer(peerId, pc)
            } catch (err) {
              console.warn(`[FIX] Failed to attach track to ${peerId}`, err)
            }
          }
        }

        isInitializedRef.current = true
        setLocalStream(stream)
        refreshMediaFlags()
        console.log("[WebRTC] Local stream initialized", {
          audioTracks: stream.getAudioTracks().length,
          videoTracks: stream.getVideoTracks().length,
        })
        return stream
      } catch (err) {
        const error = new Error(`Failed to get media devices: ${err}`)
        setError(error.message)
        onError?.(error)
        throw error
      } finally {
        localStreamInitPromiseRef.current = null
      }
    })()

    try {
      return await localStreamInitPromiseRef.current
    } catch (err) {
      throw err
    }
  }, [onError, getOrCreateLocalStream, refreshMediaFlags, triggerRenegotiationForPeer])

  // Toggle audio
  const toggleAudio = useCallback(async (enabled: boolean) => {
    try {
      const stream = await initializeLocalStream(true, true)
      const audioTrack = stream.getAudioTracks()[0]
      if (audioTrack) {
        audioTrack.enabled = enabled
      }
      setTrackEnabled("audio", enabled)
      refreshMediaFlags()
      return Boolean(stream.getAudioTracks().some((track) => track.readyState === "live" && track.enabled))
    } catch (err) {
      const error = new Error(`Failed to toggle audio: ${err}`)
      setError(error.message)
      onError?.(error)
      return false
    }
  }, [initializeLocalStream, onError, refreshMediaFlags, setTrackEnabled])

  // Toggle video
  const toggleVideo = useCallback(async (enabled: boolean) => {
    try {
      const stream = await initializeLocalStream(true, true)
      const videoTrack = stream.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = enabled
      }
      setTrackEnabled("video", enabled)
      refreshMediaFlags()
      return Boolean(stream.getVideoTracks().some((track) => track.readyState === "live" && track.enabled))
    } catch (err) {
      const error = new Error(`Failed to toggle video: ${err}`)
      setError(error.message)
      onError?.(error)
      return false
    }
  }, [initializeLocalStream, onError, refreshMediaFlags, setTrackEnabled])

  // Create peer connection
  const createPeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      const existingPeerConnection = peerConnectionsRef.current.get(peerId)
      if (existingPeerConnection) {
        return existingPeerConnection
      }

      const config: RTCConfiguration = {
        iceServers,
        iceTransportPolicy: "relay", // 🔥 FORCE THIS
        iceCandidatePoolSize: 10,
      }

      const peerConnection = new RTCPeerConnection(config)

      // Add local stream tracks
      ensureLocalTracksOnPeerConnection(peerConnection)

      // Handle remote stream
      peerConnection.ontrack = (event) => {
        console.log("[TRACK RECEIVED]:", event.streams)
        const [eventStream] = event.streams
        let remoteStream = remoteStreamsRef.current.get(peerId)

        // Prefer the stream provided by ontrack so placeholder streams are replaced by real media.
        if (eventStream) {
          remoteStream = eventStream
          remoteStreamsRef.current.set(peerId, remoteStream)
        } else {
          if (!remoteStream) {
            remoteStream = new MediaStream()
            remoteStreamsRef.current.set(peerId, remoteStream)
          }
          remoteStream.addTrack(event.track)
        }

        const newPeer: RemotePeer = { userId: peerId, stream: remoteStream }
        setRemotePeers((prev) => new Map(prev).set(peerId, newPeer))
        onRemotePeerAdded?.(newPeer)
      }

      // Handle connection state changes
      peerConnection.onconnectionstatechange = () => {
        console.log("Connection State:", peerConnection.connectionState, "peer:", peerId)
        console.log(`[WebRTC] Connection state with ${peerId}: ${peerConnection.connectionState}`)
        onConnectionStateChange?.(peerConnection.connectionState)

        if (peerConnection.connectionState === "disconnected") {
          void tryIceRestart(peerId, peerConnection)
        }

        if (peerConnection.connectionState === "failed") {
          void tryIceRestart(peerId, peerConnection)
          window.setTimeout(() => {
            const current = peerConnectionsRef.current.get(peerId)
            if (current !== peerConnection) return
            if (current.connectionState === "failed") {
              console.log(`[WebRTC] Recreating peer connection for ${peerId} after failed state`)
              closePeerConnection(peerId)
            }
          }, 1500)
        }

        if (peerConnection.connectionState === "closed") {
          console.log(`[WebRTC] Closing peer connection with ${peerId} due to state ${peerConnection.connectionState}`)
          closePeerConnection(peerId)
        }
      }

      // Handle ICE connection state changes
      peerConnection.oniceconnectionstatechange = () => {
        console.log("ICE State:", peerConnection.iceConnectionState, "peer:", peerId)
        console.log("[ICE STATE]:", peerConnection.iceConnectionState, "peer:", peerId)
        if (
          peerConnection.iceConnectionState === "disconnected" ||
          peerConnection.iceConnectionState === "failed"
        ) {
          void tryIceRestart(peerId, peerConnection)
        }
      }

      // Handle signaling state changes
      peerConnection.onsignalingstatechange = () => {
        console.log(`[WebRTC] Signaling state with ${peerId}: ${peerConnection.signalingState}`)
      }

      // Handle ICE candidates
      peerConnection.onicecandidate = async (event) => {
        if (event.candidate) {
          console.log("[ICE] Sending candidate:", event.candidate, "peer:", peerId)
          const handler = iceCandidateHandlersRef.current.get(peerId)
          if (handler) {
            await handler(event.candidate)
          } else if (onIceCandidate) {
            await onIceCandidate(peerId, event.candidate)
          }
        }
        console.log("[ICE TYPE]:", event.candidate?.candidate)
      }
      

      peerConnection.onnegotiationneeded = async () => {
        try {
          if (!onNegotiationNeeded) return
          if (shouldCreateOffer && !shouldCreateOffer(peerId)) return
          if (makingOfferRef.current.get(peerId)) return
          if (peerConnection.signalingState !== "stable") return

          console.log(`[WebRTC] onnegotiationneeded for ${peerId}`)
          makingOfferRef.current.set(peerId, true)
          const offer = await peerConnection.createOffer()
          await peerConnection.setLocalDescription(offer)
          if (peerConnection.localDescription) {
            await onNegotiationNeeded(peerId, peerConnection.localDescription)
          }
        } catch (err) {
          console.warn(`[WebRTC] Negotiationneeded failed for ${peerId}:`, err)
        } finally {
          makingOfferRef.current.set(peerId, false)
        }
      }

      // Handle data channel
      peerConnection.ondatachannel = (event) => {
        dataChannelsRef.current.set(peerId, event.channel)
      }

      peerConnectionsRef.current.set(peerId, peerConnection)
      return peerConnection
    },
    [
      iceServers,
      onConnectionStateChange,
      onIceCandidate,
      onNegotiationNeeded,
      onRemotePeerAdded,
      tryIceRestart,
      shouldCreateOffer,
      ensureLocalTracksOnPeerConnection,
    ]
  )

  // Close peer connection
  const closePeerConnection = useCallback((peerId: string) => {
    const peerConnection = peerConnectionsRef.current.get(peerId)
    if (peerConnection) {
      console.log(`[WebRTC] Closing peer connection for ${peerId}`)
      peerConnection.close()
      peerConnectionsRef.current.delete(peerId)
    }
    makingOfferRef.current.delete(peerId)
    iceCandidateHandlersRef.current.delete(peerId)
    remoteStreamsRef.current.delete(peerId)
    pendingIceCandidatesRef.current.delete(peerId)
    iceRestartAttemptsRef.current.delete(peerId)
    iceRestartInFlightRef.current.delete(peerId)

    const dataChannel = dataChannelsRef.current.get(peerId)
    if (dataChannel) {
      dataChannel.close()
      dataChannelsRef.current.delete(peerId)
    }

    setRemotePeers((prev) => {
      const updated = new Map(prev)
      updated.delete(peerId)
      return updated
    })
    onRemotePeerRemoved?.(peerId)
  }, [onRemotePeerRemoved])

  const closeAllPeerConnections = useCallback(() => {
    console.log("[WebRTC] closeAllPeerConnections called")
    const peerIds = Array.from(peerConnectionsRef.current.keys())
    peerIds.forEach((peerId) => closePeerConnection(peerId))
  }, [closePeerConnection])

  // Send offer
  const sendOffer = useCallback(
    async (peerId: string, onIceCandidate: (candidate: RTCIceCandidateInit) => Promise<void>) => {
      if (!localStreamRef.current || localStreamRef.current.getTracks().length === 0) {
        await initializeLocalStream(true, true)
      }
      console.log("[DEBUG] Peer connections:", peerConnectionsRef.current)
      console.log("[DEBUG] Local tracks:", localStreamRef.current?.getTracks())
      const peerConnection = peerConnectionsRef.current.get(peerId) || createPeerConnection(peerId)
      ensureLocalTracksOnPeerConnection(peerConnection)
      iceCandidateHandlersRef.current.set(peerId, onIceCandidate)
      makingOfferRef.current.set(peerId, true)

      try {
        const offer = await peerConnection.createOffer()
        await peerConnection.setLocalDescription(offer)

        return offer
      } finally {
        makingOfferRef.current.set(peerId, false)
      }
    },
    [createPeerConnection, ensureLocalTracksOnPeerConnection, initializeLocalStream]
  )

  // Send answer
  const sendAnswer = useCallback(
    async (peerId: string, offer: RTCSessionDescription, onIceCandidate: (candidate: RTCIceCandidateInit) => Promise<void>) => {
      if (!localStreamRef.current || localStreamRef.current.getTracks().length === 0) {
        await initializeLocalStream(true, true)
      }
      console.log("[DEBUG] Peer connections:", peerConnectionsRef.current)
      console.log("[DEBUG] Local tracks:", localStreamRef.current?.getTracks())
      let peerConnection = peerConnectionsRef.current.get(peerId)
      if (!peerConnection) {
        peerConnection = createPeerConnection(peerId)
      }
      ensureLocalTracksOnPeerConnection(peerConnection)

      iceCandidateHandlersRef.current.set(peerId, onIceCandidate)

      await peerConnection.setRemoteDescription(new RTCSessionDescription(offer))
      await flushPendingIceCandidates(peerId, peerConnection)

      const answer = await peerConnection.createAnswer()
      await peerConnection.setLocalDescription(answer)

      return answer
    },
    [createPeerConnection, ensureLocalTracksOnPeerConnection, flushPendingIceCandidates, initializeLocalStream]
  )

  // Handle incoming offer
  const handleOffer = useCallback(
    async (peerId: string, offer: RTCSessionDescription, onIceCandidate: (candidate: RTCIceCandidateInit) => Promise<void>) => {
      let peerConnection = peerConnectionsRef.current.get(peerId)
      if (!peerConnection) {
        peerConnection = createPeerConnection(peerId)
      }

      iceCandidateHandlersRef.current.set(peerId, onIceCandidate)

      const offerCollision =
        makingOfferRef.current.get(peerId) === true ||
        peerConnection.signalingState !== "stable"
      const polite = isPolitePeer ? isPolitePeer(peerId) : true
      if (offerCollision && !polite) {
        console.log(`[WebRTC] Ignoring offer collision from ${peerId} (impolite side)`)
        return null
      }

      if (offerCollision && polite && peerConnection.signalingState !== "stable") {
        try {
          await peerConnection.setLocalDescription({ type: "rollback" })
        } catch (err) {
          console.warn(`[WebRTC] Rollback failed for ${peerId}:`, err)
        }
      }

      const answer = await sendAnswer(peerId, offer, onIceCandidate)
      return answer
    },
    [createPeerConnection, isPolitePeer, sendAnswer]
  )

  // Handle incoming answer
  const handleAnswer = useCallback(async (peerId: string, answer: RTCSessionDescription) => {
    const peerConnection = peerConnectionsRef.current.get(peerId)
    if (peerConnection && peerConnection.signalingState === "have-local-offer") {
      await peerConnection.setRemoteDescription(new RTCSessionDescription(answer))
      await flushPendingIceCandidates(peerId, peerConnection)
    }
  }, [flushPendingIceCandidates])

  // Handle incoming ICE candidate
  const handleIceCandidate = useCallback(
    async (peerId: string, candidate: RTCIceCandidateInit) => {
      const peerConnection = peerConnectionsRef.current.get(peerId)
      if (!peerConnection) {
        console.log("[ICE] Receiving candidate before peer exists, queueing:", candidate, "peer:", peerId)
        const queue = pendingIceCandidatesRef.current.get(peerId) || []
        queue.push(candidate)
        pendingIceCandidatesRef.current.set(peerId, queue)
        return
      }

      if (!peerConnection.remoteDescription) {
        console.log("[ICE] Receiving candidate before remote description, queueing:", candidate, "peer:", peerId)
        const queue = pendingIceCandidatesRef.current.get(peerId) || []
        queue.push(candidate)
        pendingIceCandidatesRef.current.set(peerId, queue)
        return
      }

      try {
        console.log("[ICE] Receiving candidate:", candidate, "peer:", peerId)
        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate))
      } catch (err) {
        console.error("[ICE] Failed to add candidate:", err, "peer:", peerId)
      }
    },
    []
  )

  // Cleanup
  const cleanup = useCallback(() => {
    console.log("[WebRTC] cleanup called")
    // Close all peer connections
    closeAllPeerConnections()

    // Close all data channels
    dataChannelsRef.current.forEach((dc) => dc.close())
    dataChannelsRef.current.clear()
    iceCandidateHandlersRef.current.clear()
    makingOfferRef.current.clear()
    remoteStreamsRef.current.clear()
    pendingIceCandidatesRef.current.clear()
    iceRestartAttemptsRef.current.clear()
    iceRestartInFlightRef.current.clear()

    // Stop local stream
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        console.log(`[WebRTC] Stopping local ${track.kind} track`)
        track.stop()
      })
      localStreamRef.current = null
    }

    isInitializedRef.current = false
    localStreamInitPromiseRef.current = null
    setLocalStream(null)
    setRemotePeers(new Map())
    setIsAudioEnabled(false)
    setIsVideoEnabled(false)
  }, [closeAllPeerConnections])

  return {
    localStream,
    remotePeers,
    isAudioEnabled,
    isVideoEnabled,
    error,
    initializeLocalStream,
    toggleAudio,
    toggleVideo,
    createPeerConnection,
    closePeerConnection,
    closeAllPeerConnections,
    sendOffer,
    sendAnswer,
    handleOffer,
    handleAnswer,
    handleIceCandidate,
    cleanup,
    peerConnections: peerConnectionsRef.current,
  }
}
