"use client"
// components/group-vc.tsx


import React, { useEffect, useState, useCallback, useRef, useMemo } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import UserAvatar from "./user-avatar"
import { Mic, MicOff, Video, VideoOff, PhoneOff, Users } from "lucide-react"
import { useWebRTC } from "@/hooks/useWebRTC"
import { signalingService } from "@/lib/webrtc-signaling"
import { safeUnsubscribe } from "@/lib/firestore-utils"

type Unsubscribe = () => void

interface GroupVCProps {
  groupId: string
  userId: string
  userName: string
  userAvatar?: string
  onExit: () => void
}

interface Participant {
  userId: string
  userName: string
  userAvatar?: string
  micEnabled?: boolean
  videoEnabled?: boolean
}

export default function GroupVC({
  groupId,
  userId,
  userName,
  userAvatar,
  onExit,
}: GroupVCProps) {
  const [participants, setParticipants] = useState<Participant[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRequestingPermissions, setIsRequestingPermissions] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mediaReady, setMediaReady] = useState(false)
  const [participantReady, setParticipantReady] = useState(false)
  const [signalingReady, setSignalingReady] = useState(false)
  const [showSlowSetupWarning, setShowSlowSetupWarning] = useState(false)
  const [activeSpeakers, setActiveSpeakers] = useState<Set<string>>(new Set())
  const videoRefsRef = useRef<Map<string, HTMLVideoElement>>(new Map())
  const audioRefsRef = useRef<Map<string, HTMLAudioElement>>(new Map())
  const participantCacheRef = useRef<Map<string, Participant>>(new Map())
  const analyserRef = useRef<Map<string, AnalyserNode>>(new Map())
  const animationFrameRef = useRef<Map<string, number>>(new Map())
  const audioContextsRef = useRef<Map<string, AudioContext>>(new Map())
  const signalingUnsubscribeRef = useRef<Unsubscribe | null>(null)
  const mediaInitializedRef = useRef(false)
  const signalingStartedRef = useRef(false)
  const signalingStartingRef = useRef(false)
  const shouldOfferToPeer = useCallback((peerId: string) => userId < peerId, [userId])
  const forwardGroupIceCandidate = useCallback(
    async (peerId: string, candidate: RTCIceCandidateInit) => {
      if (!candidate.candidate) return
      await signalingService.sendGroupCandidate(
        groupId,
        userId,
        candidate.candidate,
        candidate.sdpMLineIndex ?? null,
        candidate.sdpMid ?? null,
        peerId
      )
    },
    [groupId, userId]
  )

  const webrtc = useWebRTC({
    isPolitePeer: (peerId) => !shouldOfferToPeer(peerId),
    shouldCreateOffer: (peerId) => shouldOfferToPeer(peerId),
    onNegotiationNeeded: async (peerId, offer) => {
      if (!signalingStartedRef.current) return
      if (offer.type !== "offer") return
      await signalingService.sendGroupOffer(groupId, userId, offer.sdp || "", peerId)
    },
    onIceCandidate: async (peerId, candidate) => {
      if (!signalingStartedRef.current) return
      await forwardGroupIceCandidate(peerId, candidate)
    },
    onConnectionStateChange: (state) => {
      if (state === "connected") {
        setShowSlowSetupWarning(false)
      }
    },
    onRemotePeerAdded: (peer) => {
      console.log(`[GroupVC] Remote peer added: ${peer.userId}`)
      // Set the remote peer's stream to the video element
      if (videoRefsRef.current.has(peer.userId)) {
        const videoElement = videoRefsRef.current.get(peer.userId)
        if (videoElement) {
          videoElement.srcObject = peer.stream
        }
      }
      if (audioRefsRef.current.has(peer.userId)) {
        const audioElement = audioRefsRef.current.get(peer.userId)
        if (audioElement) {
          audioElement.srcObject = peer.stream
          audioElement.muted = false
          audioElement.play().catch(() => null)
        }
      }
    },
    onRemotePeerRemoved: (userId) => {
      console.log(`[GroupVC] Remote peer removed: ${userId}`)
      videoRefsRef.current.delete(userId)
      audioRefsRef.current.delete(userId)
      analyserRef.current.delete(userId)
      const frame = animationFrameRef.current.get(userId)
      if (frame) {
        cancelAnimationFrame(frame)
        animationFrameRef.current.delete(userId)
      }
      const audioContext = audioContextsRef.current.get(userId)
      if (audioContext) {
        audioContext.close().catch(() => null)
        audioContextsRef.current.delete(userId)
      }
      setActiveSpeakers(prev => {
        const updated = new Set(prev)
        updated.delete(userId)
        return updated
      })
    },
    onError: (error) => {
      console.error("WebRTC Error:", error)
    },
  })

  const localParticipant = useMemo<Participant>(
    () => ({
      userId,
      userName,
      userAvatar,
      micEnabled: webrtc.isAudioEnabled,
      videoEnabled: webrtc.isVideoEnabled,
    }),
    [userId, userName, userAvatar, webrtc.isAudioEnabled, webrtc.isVideoEnabled]
  )

  const displayParticipants = useMemo(() => {
    const merged = new Map<string, Participant>()

    participants.forEach((participant) => {
      if (!participant.userId) return
      merged.set(participant.userId, participant)
    })

    merged.set(localParticipant.userId, localParticipant)

    webrtc.remotePeers.forEach((_, peerId) => {
      if (!merged.has(peerId)) {
        const cached = participantCacheRef.current.get(peerId)
        merged.set(peerId, {
          userId: peerId,
          userName: cached?.userName || "Participant",
          userAvatar: cached?.userAvatar,
        })
      }
    })

    return Array.from(merged.values())
  }, [localParticipant, participants, webrtc.remotePeers])

  // Initialize local media before signaling/peer creation.
  const initializeLocalMedia = useCallback(async (audio: boolean, video: boolean) => {
    setIsRequestingPermissions(true)
    try {
      const stream = await webrtc.initializeLocalStream(audio, video)
      return stream
    } catch (err) {
      console.error("[GroupVC] Media initialization failed:", err)
      const message = String(err)

      if (message.includes("NotAllowedError") || message.includes("Permission denied")) {
        setError("Camera/microphone access was denied. Please allow permissions in your browser settings.")
      } else if (message.includes("NotReadableError")) {
        setError("Camera/microphone is busy in another app/tab. Close other apps and retry.")
      } else {
        setError("Could not access camera/microphone. Please check device and browser settings.")
      }
      return null
    } finally {
      setIsRequestingPermissions(false)
    }
  }, [webrtc.initializeLocalStream])

  const updateParticipantMediaState = useCallback(
    async (next: { micEnabled?: boolean; videoEnabled?: boolean }) => {
      setParticipants((prev) => {
        const current = prev.find((p) => p.userId === userId)
        const nextParticipant: Participant = {
          userId,
          userName,
          userAvatar,
          micEnabled: next.micEnabled ?? current?.micEnabled ?? false,
          videoEnabled: next.videoEnabled ?? current?.videoEnabled ?? false,
        }
        const withoutSelf = prev.filter((p) => p.userId !== userId)
        return [nextParticipant, ...withoutSelf]
      })
    },
    [userAvatar, userId, userName]
  )

  const stopAudioMonitoring = useCallback((peerId: string) => {
    const frame = animationFrameRef.current.get(peerId)
    if (frame) {
      cancelAnimationFrame(frame)
      animationFrameRef.current.delete(peerId)
    }
    const audioContext = audioContextsRef.current.get(peerId)
    if (audioContext) {
      audioContext.close().catch(() => null)
      audioContextsRef.current.delete(peerId)
    }
    analyserRef.current.delete(peerId)
    setActiveSpeakers((prev) => {
      if (!prev.has(peerId)) return prev
      const updated = new Set(prev)
      updated.delete(peerId)
      return updated
    })
  }, [])

  // Monitor audio activity for speaker detection
  const startAudioMonitoring = useCallback((peerId: string, stream: MediaStream) => {
    stopAudioMonitoring(peerId)
    if (stream.getAudioTracks().length === 0) return

    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 256
      const source = audioContext.createMediaStreamSource(stream)
      source.connect(analyser)
      analyserRef.current.set(peerId, analyser)
      audioContextsRef.current.set(peerId, audioContext)

      const dataArray = new Uint8Array(analyser.frequencyBinCount)
      let consecutiveSilent = 0
      const SPEAK_THRESHOLD = 24
      const SILENCE_THRESHOLD = 8

      const checkActivity = () => {
        analyser.getByteFrequencyData(dataArray)
        let sum = 0
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i]
        }
        const average = sum / dataArray.length

        if (average > SPEAK_THRESHOLD) {
          consecutiveSilent = 0
          setActiveSpeakers((prev) => {
            if (prev.has(peerId)) return prev
            const updated = new Set(prev)
            updated.add(peerId)
            return updated
          })
        } else {
          consecutiveSilent += 1
          if (consecutiveSilent > SILENCE_THRESHOLD) {
            setActiveSpeakers((prev) => {
              if (!prev.has(peerId)) return prev
              const updated = new Set(prev)
              updated.delete(peerId)
              return updated
            })
          }
        }

        const frame = requestAnimationFrame(checkActivity)
        animationFrameRef.current.set(peerId, frame)
      }

      const frame = requestAnimationFrame(checkActivity)
      animationFrameRef.current.set(peerId, frame)
    } catch (err) {
      console.error(`[GroupVC] Failed to setup analyser for ${peerId}:`, err)
    }
  }, [stopAudioMonitoring])

  // Step 1: local media first (run once per call session)
  useEffect(() => {
    if (mediaInitializedRef.current) return
    mediaInitializedRef.current = true

    const initMedia = async () => {
      const stream = await initializeLocalMedia(true, true)
      if (!stream) {
        mediaInitializedRef.current = false
        return
      }
      setMediaReady(true)
    }

    initMedia()
  }, [initializeLocalMedia])

  // Step 2: mark participant ready after local media is available
  useEffect(() => {
    if (!mediaReady) return
    setIsLoading(false)
    setParticipantReady(true)
    setParticipants((prev) => {
      const exists = prev.some((p) => p.userId === userId)
      if (exists) return prev
      return [{ userId, userName, userAvatar, micEnabled: true, videoEnabled: true }, ...prev]
    })

    // Cleanup
    return () => {
      setParticipantReady(false)
      setParticipants((prev) => prev.filter((p) => p.userId !== userId))
    }
  }, [userId, userName, userAvatar, mediaReady])

  const startSignalingSession = useCallback(async () => {
    if (!mediaReady || !participantReady || signalingStartedRef.current || signalingStartingRef.current) return
    signalingStartingRef.current = true
    try {
      console.log("[GroupVC] Initializing WebRTC...")
      console.log("[GroupVC] WebRTC initialized, local stream ready")

      const signalingUnsub = await signalingService.listenToGroupSignaling(
        groupId,
        userId,
        async (offer) => {
          console.log("[GroupVC] Received offer from", offer.from)
          const peerConnection = webrtc.peerConnections.get(offer.from) ||
            webrtc.createPeerConnection(offer.from)

          try {
            const answer = await webrtc.handleOffer(
              offer.from,
              new RTCSessionDescription(offer.data as RTCSessionDescriptionInit),
              async (candidate) => {
                await forwardGroupIceCandidate(offer.from, candidate)
              }
            )

            if (answer) {
              await signalingService.sendGroupAnswer(
                groupId,
                userId,
                (answer as RTCSessionDescription).sdp,
                offer.from
              )
            }
          } catch (error) {
            console.error("Failed to handle offer:", error)
          }
        },
        async (answer) => {
          try {
            console.log("[GroupVC] Received answer from", answer.from)
            await webrtc.handleAnswer(
              answer.from,
              new RTCSessionDescription(answer.data as RTCSessionDescriptionInit)
            )
          } catch (error) {
            console.error("Failed to handle answer:", error)
          }
        },
        async (candidate) => {
          try {
            const iceCandidate = candidate.data as RTCIceCandidateInit
            await webrtc.handleIceCandidate(candidate.from, iceCandidate)
          } catch (error) {
            console.error("Failed to handle ICE candidate:", error)
          }
        },
        {
          onPeerJoined: (peerId) => {
            if (peerId === userId) return
            setParticipants((prev) => {
              if (prev.some((p) => p.userId === peerId)) return prev
              const cached = participantCacheRef.current.get(peerId)
              return [
                ...prev,
                {
                  userId: peerId,
                  userName: cached?.userName || "Participant",
                  userAvatar: cached?.userAvatar,
                  micEnabled: true,
                  videoEnabled: true,
                },
              ]
            })
            if (webrtc.peerConnections.has(peerId)) return
            if (shouldOfferToPeer(peerId)) {
              console.log(`[GroupVC] Signaling peer joined ${peerId}, initiating offer`)
              void initiateConnection(peerId)
            } else {
              console.log(`[GroupVC] Signaling peer joined ${peerId}, waiting for offer`)
              webrtc.createPeerConnection(peerId)
            }
          },
          onPeerLeft: (peerId) => {
            setParticipants((prev) => prev.filter((p) => p.userId !== peerId))
            webrtc.closePeerConnection(peerId)
          },
        }
      )

      signalingUnsubscribeRef.current = signalingUnsub
      signalingStartedRef.current = true
      signalingStartingRef.current = false
      setSignalingReady(true)
    } catch (error) {
      signalingStartedRef.current = false
      signalingStartingRef.current = false
      setSignalingReady(false)
      console.error("Failed to initialize WebRTC:", error)
    }
  }, [groupId, userId, mediaReady, participantReady, webrtc])

  // Step 3: signaling starts after participant registration
  useEffect(() => {
    startSignalingSession()
  }, [startSignalingSession])

  // Initiate connection with a participant
  const initiateConnection = useCallback(async (peerId: string) => {
    try {
      console.log(`[GroupVC] Initiating WebRTC connection with ${peerId}`)
      const offer = await webrtc.sendOffer(peerId, async (candidate) => {
        await forwardGroupIceCandidate(peerId, candidate)
      })

      console.log(`[GroupVC] Sending offer to ${peerId}`)
      await signalingService.sendGroupOffer(groupId, userId, (offer as RTCSessionDescription).sdp, peerId)
    } catch (error) {
      console.error("Failed to initiate connection:", error)
    }
  }, [groupId, userId, webrtc, forwardGroupIceCandidate])

  useEffect(() => {
    webrtc.remotePeers.forEach((peer) => {
      if (!analyserRef.current.has(peer.userId)) {
        console.log(`[GroupVC] Setting up audio analyser for ${peer.userId}`)
        startAudioMonitoring(peer.userId, peer.stream)
      }
    })
  }, [webrtc.remotePeers, startAudioMonitoring])

  useEffect(() => {
    if (!signalingReady || !signalingStartedRef.current || !signalingUnsubscribeRef.current) return

    for (const participant of participants) {
      if (participant.userId === userId) continue
      if (webrtc.peerConnections.has(participant.userId)) continue

      if (shouldOfferToPeer(participant.userId)) {
        console.log(`[GroupVC] Initiating connection with ${participant.userName} (polite initiator)`)
        initiateConnection(participant.userId)
      } else {
        console.log(`[GroupVC] Waiting for offer from ${participant.userName} (non-initiator)`)
        webrtc.createPeerConnection(participant.userId)
      }
    }
  }, [participants, userId, initiateConnection, shouldOfferToPeer, webrtc, signalingReady])

  useEffect(() => {
    const remoteParticipantCount = participants.filter((p) => p.userId !== userId).length
    const hasPeerSession =
      webrtc.remotePeers.size > 0 ||
      Array.from(webrtc.peerConnections.values()).some(
        (pc) =>
          pc.connectionState === "connected" ||
          pc.connectionState === "connecting" ||
          pc.iceConnectionState === "connected" ||
          pc.iceConnectionState === "checking"
      )

    if (remoteParticipantCount <= 0 || hasPeerSession) {
      setShowSlowSetupWarning(false)
      return
    }

    const timeoutId = window.setTimeout(() => {
      const hasPeerSessionAfterTimeout =
        webrtc.remotePeers.size > 0 ||
        Array.from(webrtc.peerConnections.values()).some(
          (pc) =>
            pc.connectionState === "connected" ||
            pc.connectionState === "connecting" ||
            pc.iceConnectionState === "connected" ||
            pc.iceConnectionState === "checking"
        )

      if (remoteParticipantCount > 0 && !hasPeerSessionAfterTimeout) {
        setShowSlowSetupWarning(true)
      }
    }, 10000)

    return () => window.clearTimeout(timeoutId)
  }, [participants, userId, webrtc.remotePeers, webrtc.peerConnections])

  const handleRetry = useCallback(async () => {
    setError(null)
    setShowSlowSetupWarning(false)

    webrtc.closeAllPeerConnections()
    if (signalingUnsubscribeRef.current) {
      signalingUnsubscribeRef.current()
      signalingUnsubscribeRef.current = null
    }
    signalingService.unsubscribe(`group-${groupId}`)
    signalingStartedRef.current = false
    signalingStartingRef.current = false
    setSignalingReady(false)

    if (!webrtc.localStream) {
      const stream = await initializeLocalMedia(true, true)
      if (stream) {
        setMediaReady(true)
      }
    }
    await startSignalingSession()
  }, [groupId, initializeLocalMedia, startAudioMonitoring, startSignalingSession, userId, webrtc])

  const handleToggleAudio = useCallback(async () => {
    const nextEnabled = !webrtc.isAudioEnabled
    const enabled = await webrtc.toggleAudio(nextEnabled)

    if (enabled && webrtc.localStream) {
      startAudioMonitoring(userId, webrtc.localStream)
    } else if (!enabled) {
      stopAudioMonitoring(userId)
    }

    await updateParticipantMediaState({ micEnabled: enabled })
  }, [startAudioMonitoring, stopAudioMonitoring, updateParticipantMediaState, userId, webrtc])

  const handleToggleVideo = useCallback(async () => {
    const nextEnabled = !webrtc.isVideoEnabled
    const enabled = await webrtc.toggleVideo(nextEnabled)
    await updateParticipantMediaState({ videoEnabled: enabled })
  }, [updateParticipantMediaState, webrtc])

  useEffect(() => {
    if (!participantReady) return
    updateParticipantMediaState({
      micEnabled: webrtc.isAudioEnabled,
      videoEnabled: webrtc.isVideoEnabled,
    })
  }, [participantReady, updateParticipantMediaState, webrtc.isAudioEnabled, webrtc.isVideoEnabled])

  // Handle exit
  const handleExit = useCallback(async () => {
    // Cleanup WebRTC
    webrtc.cleanup()

    // Cleanup signaling
    if (signalingUnsubscribeRef.current) {
      safeUnsubscribe(signalingUnsubscribeRef.current)
      signalingUnsubscribeRef.current = null
    }
    signalingService.unsubscribe(`group-${groupId}`)
    signalingStartedRef.current = false
    signalingStartingRef.current = false
    setSignalingReady(false)
    mediaInitializedRef.current = false

    onExit()
  }, [groupId, onExit, webrtc])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      animationFrameRef.current.forEach((frame) => cancelAnimationFrame(frame))
      animationFrameRef.current.clear()
      audioContextsRef.current.forEach((ctx) => {
        ctx.close().catch(() => null)
      })
      audioContextsRef.current.clear()
      analyserRef.current.clear()
      webrtc.cleanup()
      safeUnsubscribe(signalingUnsubscribeRef.current)
      signalingStartedRef.current = false
      signalingStartingRef.current = false
      setSignalingReady(false)
      mediaInitializedRef.current = false
    }
  }, [])

  return (
    <div className="flex-1 relative bg-gradient-to-br from-background to-muted overflow-hidden flex flex-col">
      {/* Error / Warning State */}
      {(error || showSlowSetupWarning) && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 max-w-md">
          <Card className={`p-4 ${error ? "bg-red-500/20 border-red-500/50" : "bg-amber-500/20 border-amber-500/50"}`}>
            <div className="flex items-center gap-3">
              <p className={`text-sm font-medium ${error ? "text-red-700" : "text-amber-800"}`}>
                {error || "Call setup is taking longer than expected. You can still retry or rejoin."}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="h-8 bg-background/80"
                onClick={handleRetry}
              >
                Retry
              </Button>
            </div>
          </Card>
        </div>
      )}
      
      {/* Loading State */}
      {(isLoading || isRequestingPermissions) && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-20">
          <Card className="p-8 bg-card border-border">
            <div className="flex flex-col items-center gap-4">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
              <p className="text-foreground font-medium">Initializing video call...</p>
              {isRequestingPermissions ? (
                <p className="text-muted-foreground text-sm max-w-xs text-center">
                  Waiting for media device access...
                </p>
              ) : error ? (
                <p className="text-red-500 text-sm max-w-xs text-center">{error}</p>
              ) : null}
            </div>
          </Card>
        </div>
      )}

      {/* Video Grid */}
      <div
        className="grid gap-4 h-full p-6"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}
      >
        {displayParticipants.map((participant) => (
          <Card
            key={participant.userId}
            className={`relative bg-card/80 backdrop-blur-sm border-border overflow-hidden group hover:ring-2 ring-primary transition-all ${
              activeSpeakers.has(participant.userId)
                ? "border-green-500/70 ring-2 ring-green-500 shadow-lg shadow-green-500/50"
                : ""
            }`}
          >
            {/* Background */}
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary/10 to-accent/10">
              <UserAvatar
                name={participant.userName}
                avatar={participant.userAvatar}
                size="lg"
              />
            </div>

            {/* Remote Video */}
            {participant.userId !== userId && (
              <>
                {webrtc.remotePeers.get(participant.userId)?.stream && (
  <video
    key={`remote-${participant.userId}`}
    ref={(el) => {
      if (!el) return

      videoRefsRef.current.set(participant.userId, el)

      const stream = webrtc.remotePeers.get(participant.userId)?.stream
      if (!stream) return

      // 🚨 only set once
      if (el.srcObject !== stream) {
        console.log("[FIX] Setting remote stream:", stream)
        el.srcObject = stream

        el.onloadedmetadata = () => {
          el.play().catch((err) => {
            console.warn("[FIX] Autoplay blocked:", err)
          })
        }
      }
    }}
    autoPlay
    playsInline
    muted
    className="absolute inset-0 w-full h-full object-cover"
  />
)}
                <audio
                  autoPlay
                  playsInline
                  muted={false}
                  ref={(el) => {
  if (!el) return

  audioRefsRef.current.set(participant.userId, el)

  const stream = webrtc.remotePeers.get(participant.userId)?.stream
  if (!stream) return

  if (el.srcObject !== stream) {
    el.srcObject = stream

    el.onloadedmetadata = () => {
      el.play().catch(() => {
        console.warn("[FIX] Audio autoplay blocked")
      })
    }
  }
}}
                />
                {!webrtc.remotePeers.get(participant.userId)?.stream && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="flex flex-col items-center gap-2">
                      <UserAvatar
                        name={participant.userName}
                        avatar={participant.userAvatar}
                        size="lg"
                      />
                      <p className="text-xs text-muted-foreground">Camera off</p>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Local Video */}
            {participant.userId === userId && (
              <>
                {webrtc.localStream && (
                  <video
                    key={`local-${userId}`}
                    autoPlay
                    playsInline
                    muted
                    ref={(el) => {
  if (!el || !webrtc.localStream) return

  if (el.srcObject !== webrtc.localStream) {
    console.log("[FIX] Setting local stream:", webrtc.localStream)
    el.srcObject = webrtc.localStream

    el.onloadedmetadata = () => {
      el.play().catch((err) => {
        console.warn("[FIX] Autoplay blocked:", err)
      })
    }
  }
}}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
                {!webrtc.localStream && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="flex flex-col items-center gap-2">
                      <UserAvatar
                        name={participant.userName}
                        avatar={participant.userAvatar}
                        size="lg"
                      />
                      <p className="text-xs text-muted-foreground">Camera off</p>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Participant Info */}
            <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/60 to-transparent">
              <div className="flex items-center justify-between">
                <span className="text-white font-medium text-sm">{participant.userName}</span>
                <div className="flex gap-1">
                  {participant.videoEnabled === false && (
                    <VideoOff className="w-4 h-4 text-red-500" />
                  )}
                  {participant.micEnabled === false && (
                    <MicOff className="w-4 h-4 text-red-500" />
                  )}
                </div>
              </div>
            </div>

            {/* "You" Badge + Speaking Indicator */}
            {participant.userId === userId && (
              <div className="absolute top-3 right-3 flex gap-2">
                <Badge className="bg-primary">You</Badge>
                {activeSpeakers.has(participant.userId) && (
                  <Badge className="bg-green-500 animate-pulse">Speaking</Badge>
                )}
              </div>
            )}
            
            {/* Speaking Indicator for others */}
            {participant.userId !== userId && activeSpeakers.has(participant.userId) && (
              <div className="absolute top-3 right-3">
                <Badge className="bg-green-500 animate-pulse">Speaking</Badge>
              </div>
            )}
          </Card>
        ))}
      </div>

      {/* Participant Count */}
      <div className="absolute top-4 left-4 z-10">
        <Badge variant="secondary" className="bg-black/50 text-white border-0">
          <Users className="w-3 h-3 mr-1" />
          {displayParticipants.length} in call
        </Badge>
      </div>

      {/* Control Bar */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10">
        <Card className="px-6 py-4 bg-card/95 backdrop-blur-sm border-border shadow-xl">
          <div className="flex items-center gap-3">
            <Button
              variant={webrtc.isAudioEnabled ? "outline" : "destructive"}
              size="icon"
              className="w-12 h-12 rounded-full transition-all hover:scale-110"
              onClick={handleToggleAudio}
            >
              {webrtc.isAudioEnabled ? (
                <Mic className="w-5 h-5" />
              ) : (
                <MicOff className="w-5 h-5" />
              )}
            </Button>

            <Button
              variant={webrtc.isVideoEnabled ? "outline" : "destructive"}
              size="icon"
              className="w-12 h-12 rounded-full transition-all hover:scale-110"
              onClick={handleToggleVideo}
            >
              {webrtc.isVideoEnabled ? (
                <Video className="w-5 h-5" />
              ) : (
                <VideoOff className="w-5 h-5" />
              )}
            </Button>

            <Button
              variant="destructive"
              size="icon"
              className="w-12 h-12 rounded-full transition-all hover:scale-110"
              onClick={handleExit}
            >
              <PhoneOff className="w-5 h-5" />
            </Button>
          </div>
        </Card>
      </div>
    </div>
  )
}
