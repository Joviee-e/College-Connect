"use client"
// components/private-call.tsx


import React, { useEffect, useState, useCallback, useRef } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import UserAvatar from "./user-avatar"
import { Mic, MicOff, Video, VideoOff, PhoneOff, Phone } from "lucide-react"
import { useWebRTC } from "@/hooks/useWebRTC"
import { signalingService } from "@/lib/webrtc-signaling"

type Unsubscribe = () => void

interface PrivateCallProps {
  callId: string
  userId: string
  userName: string
  userAvatar?: string
  remoteName: string
  remoteAvatar?: string
  remoterId: string
  isInitiator: boolean // true if current user initiated the call
  onExit: () => void
  onCallRejected?: () => void
}

type CallStatus = "ringing" | "active" | "ended"

export default function PrivateCall({
  callId,
  userId,
  userName,
  userAvatar,
  remoteName,
  remoteAvatar,
  remoterId,
  isInitiator,
  onExit,
  onCallRejected,
}: PrivateCallProps) {
  const [callStatus, setCallStatus] = useState<CallStatus>(isInitiator ? "active" : "ringing")
  const [signalingUnsubscribe, setSignalingUnsubscribe] = useState<Unsubscribe | null>(null)
  const [isRequestingPermissions, setIsRequestingPermissions] = useState(false)
  const [permissionError, setPermissionError] = useState<string | null>(null)
  const [activeSpeakers, setActiveSpeakers] = useState<Set<string>>(new Set())
  const offerInFlightRef = useRef(false)
  const audioContextsRef = useRef<Map<string, AudioContext>>(new Map())
  const animationFramesRef = useRef<Map<string, number>>(new Map())
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null)
  const forwardPrivateIceCandidate = useCallback(
    async (candidate: RTCIceCandidateInit) => {
      if (!candidate.candidate) return
      await signalingService.sendPrivateCandidate(
        callId,
        userId,
        candidate.candidate,
        candidate.sdpMLineIndex ?? null,
        candidate.sdpMid ?? null
      )
    },
    [callId, userId]
  )

  const webrtc = useWebRTC({
    onNegotiationNeeded: async (peerId, offer) => {
      if (peerId !== remoterId) return
      if (offer.type !== "offer" || !offer.sdp) return
      console.log(`[PrivateCall] Sending renegotiation offer to ${peerId}`)
      await signalingService.sendPrivateOffer(callId, userId, offer.sdp)
    },
    onIceCandidate: async (peerId, candidate) => {
      if (peerId !== remoterId) return
      await forwardPrivateIceCandidate(candidate)
    },
    onError: (error) => {
      console.error("WebRTC Error:", error)
    },
  })

  const requestPermissions = useCallback(async () => {
    setIsRequestingPermissions(true)
    setPermissionError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      })
      stream.getTracks().forEach((track) => track.stop())
      return true
    } catch (err) {
      console.error("Failed to get camera/mic permissions:", err)
      setPermissionError("Camera/microphone access was denied. Please allow permissions in browser settings.")
      return false
    } finally {
      setIsRequestingPermissions(false)
    }
  }, [])

  const stopSpeakerMonitor = useCallback((speakerKey: string) => {
    const frame = animationFramesRef.current.get(speakerKey)
    if (frame) {
      cancelAnimationFrame(frame)
      animationFramesRef.current.delete(speakerKey)
    }

    const audioContext = audioContextsRef.current.get(speakerKey)
    if (audioContext) {
      audioContext.close().catch(() => null)
      audioContextsRef.current.delete(speakerKey)
    }

    setActiveSpeakers((prev) => {
      if (!prev.has(speakerKey)) return prev
      const updated = new Set(prev)
      updated.delete(speakerKey)
      return updated
    })
  }, [])

  const monitorSpeaker = useCallback((speakerKey: string, stream: MediaStream) => {
    stopSpeakerMonitor(speakerKey)
    if (stream.getAudioTracks().length === 0) return

    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 256
      const source = audioContext.createMediaStreamSource(stream)
      source.connect(analyser)
      audioContextsRef.current.set(speakerKey, audioContext)

      const dataArray = new Uint8Array(analyser.frequencyBinCount)
      let silentFrames = 0
      const SPEAK_THRESHOLD = 26
      const SILENT_FRAMES_LIMIT = 8

      const tick = () => {
        analyser.getByteFrequencyData(dataArray)

        let sum = 0
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i]
        }
        const average = sum / dataArray.length
        const isSpeaking = average > SPEAK_THRESHOLD

        if (isSpeaking) {
          silentFrames = 0
          setActiveSpeakers((prev) => {
            if (prev.has(speakerKey)) return prev
            const updated = new Set(prev)
            updated.add(speakerKey)
            return updated
          })
        } else {
          silentFrames += 1
          if (silentFrames > SILENT_FRAMES_LIMIT) {
            setActiveSpeakers((prev) => {
              if (!prev.has(speakerKey)) return prev
              const updated = new Set(prev)
              updated.delete(speakerKey)
              return updated
            })
          }
        }

        const frame = requestAnimationFrame(tick)
        animationFramesRef.current.set(speakerKey, frame)
      }

      const frame = requestAnimationFrame(tick)
      animationFramesRef.current.set(speakerKey, frame)
    } catch (error) {
      console.error(`Failed to start audio monitor for ${speakerKey}:`, error)
    }
  }, [stopSpeakerMonitor])

  useEffect(() => {
    setCallStatus(isInitiator ? "active" : "ringing")
  }, [isInitiator, callId])

  // Handle call acceptance
  const acceptCall = useCallback(async () => {
    try {
      const permissionsGranted = await requestPermissions()
      if (!permissionsGranted) return

      setCallStatus("active")

      // Initialize WebRTC after status update
      await webrtc.initializeLocalStream(true, true)

      // Setup signaling listener
      const signalingUnsub = await signalingService.listenToPrivateSignaling(
        callId,
        userId,
        async (offer) => {
          try {
            const answer = await webrtc.handleOffer(
              remoterId,
              new RTCSessionDescription(offer.data as RTCSessionDescriptionInit),
              forwardPrivateIceCandidate
            )

            await signalingService.sendPrivateAnswer(
              callId,
              userId,
              (answer as RTCSessionDescription).sdp
            )
          } catch (error) {
            console.error("Failed to handle offer:", error)
          }
        },
        async (answer) => {
          try {
            await webrtc.handleAnswer(remoterId, new RTCSessionDescription(answer.data as RTCSessionDescriptionInit))
          } catch (error) {
            console.error("Failed to handle answer:", error)
          }
        },
        async (candidate) => {
          try {
            const iceCandidate = candidate.data as RTCIceCandidateInit
            await webrtc.handleIceCandidate(remoterId, iceCandidate)
          } catch (error) {
            console.error("Failed to handle ICE candidate:", error)
          }
        },
        {
          onPeerLeft: (peerId) => {
            if (peerId !== remoterId) return
            webrtc.closePeerConnection(remoterId)
          },
        }
      )

      setSignalingUnsubscribe(signalingUnsub)
    } catch (error) {
      console.error("Failed to accept call:", error)
    }
  }, [callId, userId, remoterId, webrtc, requestPermissions, forwardPrivateIceCandidate])

  // Initiate connection with remote peer (only if initiator and active)
  const initiateConnection = useCallback(async () => {
    if (offerInFlightRef.current) return
    offerInFlightRef.current = true

    try {
      const offer = await webrtc.sendOffer(remoterId, forwardPrivateIceCandidate)

      await signalingService.sendPrivateOffer(
        callId,
        userId,
        (offer as RTCSessionDescription).sdp
      )
    } catch (error) {
      console.error("Failed to initiate connection:", error)
    } finally {
      offerInFlightRef.current = false
    }
  }, [callId, userId, remoterId, webrtc, forwardPrivateIceCandidate])

  // Initialize for initiator
  useEffect(() => {
    if (!isInitiator || callStatus !== "active") return

    const initWebRTC = async () => {
      try {
        const permissionsGranted = await requestPermissions()
        if (!permissionsGranted) return

        if (!webrtc.localStream) {
          await webrtc.initializeLocalStream(true, true)
        }

        // Setup signaling listener
        const signalingUnsub = await signalingService.listenToPrivateSignaling(
          callId,
          userId,
          async (offer) => {
            console.warn("Initiator received unexpected offer")
          },
          async (answer) => {
            try {
              await webrtc.handleAnswer(remoterId, new RTCSessionDescription(answer.data as RTCSessionDescriptionInit))
            } catch (error) {
              console.error("Failed to handle answer:", error)
            }
          },
          async (candidate) => {
            try {
              const iceCandidate = candidate.data as RTCIceCandidateInit
              await webrtc.handleIceCandidate(remoterId, iceCandidate)
            } catch (error) {
              console.error("Failed to handle ICE candidate:", error)
            }
          },
          {
            onPeerJoined: (peerId) => {
              if (peerId !== remoterId) return
              console.log("[PrivateCall] Remote peer joined signaling room; sending offer")
              void initiateConnection()
            },
            onPeerLeft: (peerId) => {
              if (peerId !== remoterId) return
              webrtc.closePeerConnection(remoterId)
            },
          }
        )

        setSignalingUnsubscribe(signalingUnsub)

        // Initiate connections after WebRTC is ready
        await initiateConnection()
      } catch (error) {
        console.error("Failed to initialize WebRTC:", error)
      }
    }

    initWebRTC()
  }, [callId, isInitiator, userId, remoterId, callStatus, webrtc, requestPermissions])

  useEffect(() => {
    if (!webrtc.localStream) {
      stopSpeakerMonitor("local")
      return
    }

    monitorSpeaker("local", webrtc.localStream)
  }, [webrtc.localStream, monitorSpeaker, stopSpeakerMonitor])

  useEffect(() => {
    const remotePeer = webrtc.remotePeers.get(remoterId)
    if (!remotePeer?.stream) {
      stopSpeakerMonitor(remoterId)
      return
    }

    monitorSpeaker(remoterId, remotePeer.stream)
  }, [webrtc.remotePeers, remoterId, monitorSpeaker, stopSpeakerMonitor])

  // Reject call
  const rejectCall = useCallback(async () => {
    setCallStatus("ended")
    onCallRejected?.()
    onExit()
  }, [onCallRejected, onExit])

  // Handle exit
  const handleExit = useCallback(async () => {
    // Cleanup WebRTC
    webrtc.cleanup()

    // Cleanup signaling
    if (signalingUnsubscribe) signalingUnsubscribe()
    signalingService.unsubscribe(`private-${callId}`)

    onExit()
  }, [callId, signalingUnsubscribe, onExit, webrtc])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      webrtc.cleanup()
      signalingUnsubscribe?.()
      animationFramesRef.current.forEach((frame) => cancelAnimationFrame(frame))
      animationFramesRef.current.clear()
      audioContextsRef.current.forEach((ctx) => {
        ctx.close().catch(() => null)
      })
      audioContextsRef.current.clear()
    }
  }, [webrtc, signalingUnsubscribe])

  if (callStatus === "ringing" && !isInitiator) {
    // Incoming call - waiting for acceptance
    return (
      <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-background to-muted">
        <Card className="w-full max-w-md p-8 bg-card border-border">
          <div className="flex flex-col items-center gap-6">
            <UserAvatar name={remoteName} avatar={remoteAvatar} size="lg" />

            <div className="text-center">
              <h2 className="text-2xl font-semibold text-foreground mb-1">{remoteName}</h2>
              <p className="text-muted-foreground">Calling you...</p>
            </div>

            <div className="flex gap-4">
              <Button
                size="lg"
                className="bg-red-500 hover:bg-red-600 rounded-full w-14 h-14 flex items-center justify-center"
                onClick={rejectCall}
              >
                <PhoneOff className="w-6 h-6" />
              </Button>

              <Button
                size="lg"
                className="bg-green-500 hover:bg-green-600 rounded-full w-14 h-14 flex items-center justify-center"
                onClick={acceptCall}
              >
                <Phone className="w-6 h-6" />
              </Button>
            </div>
          </div>
        </Card>
      </div>
    )
  }

  if (callStatus === "ended") {
    return (
      <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-background to-muted">
        <Card className="w-full max-w-md p-8 bg-card border-border text-center">
          <h2 className="text-xl font-semibold text-foreground mb-4">Call Ended</h2>
          <Button onClick={handleExit} className="w-full">
            Close
          </Button>
        </Card>
      </div>
    )
  }

  const remotePeer = webrtc.remotePeers.get(remoterId)
  const remoteStream = remotePeer?.stream ?? null
  const hasRemoteVideo = !!remoteStream
  const hasLocalVideo = !!webrtc.localStream
  const isLocalSpeaking = activeSpeakers.has("local")
  const isRemoteSpeaking = activeSpeakers.has(remoterId)

  // Active call view
  return (
    <div className="flex-1 relative bg-gradient-to-br from-background to-muted overflow-hidden">
      {permissionError && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 max-w-md">
          <Card className="p-4 bg-red-500/20 border-red-500/50">
            <p className="text-red-700 text-sm font-medium">{permissionError}</p>
          </Card>
        </div>
      )}

      {isRequestingPermissions && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40">
          <Card className="p-6 bg-card border-border text-center">
            <p className="font-medium text-foreground">Requesting camera and microphone permissions...</p>
            <p className="text-sm text-muted-foreground mt-2">
              Please click "Allow" in your browser popup.
            </p>
          </Card>
        </div>
      )}

      {/* Main Tile */}
      <div
        className={`absolute inset-0 transition-all ${
          isRemoteSpeaking ? "ring-4 ring-green-400/90 shadow-[0_0_120px_rgba(74,222,128,0.35)]" : ""
        }`}
      >
        {remoteStream && hasRemoteVideo ? (
          <video
            key={`remote-${remoterId}`}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover bg-black"
            ref={(el) => {
              if (el && remoteStream) {
                console.log("[DEBUG] Stream received:", remoteStream)
                console.log("[DEBUG] Video tracks:", remoteStream.getVideoTracks())
                console.log("[FIX] Attaching stream to video:", remoteStream)
                el.srcObject = remoteStream
                el.play().catch((err) => {
                  console.warn("[FIX] Autoplay blocked:", err)
                })
              }
            }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary/20 to-accent/20">
            <div className="text-center">
              <UserAvatar name={remoteName} avatar={remoteAvatar} size="lg" />
              <p className="text-white/90 mt-4 text-sm">
                {remoteStream ? `${remoteName}'s camera is off` : "Waiting for the other participant to join"}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Local Tile */}
      {remoteStream ? (
        <div
          className={`absolute bottom-20 right-6 w-32 h-32 rounded-lg overflow-hidden border-2 border-white/20 shadow-lg ${
            isLocalSpeaking ? "ring-2 ring-green-400 shadow-[0_0_40px_rgba(74,222,128,0.45)]" : ""
          }`}
        >
          {webrtc.localStream && hasLocalVideo ? (
            <video
              key="local-video"
              ref={(el) => {
                if (el && webrtc.localStream) {
                  console.log("[DEBUG] Stream received:", webrtc.localStream)
                  console.log("[DEBUG] Video tracks:", webrtc.localStream.getVideoTracks())
                  console.log("[FIX] Attaching stream to video:", webrtc.localStream)
                  el.srcObject = webrtc.localStream
                  el.play().catch((err) => {
                    console.warn("[FIX] Autoplay blocked:", err)
                  })
                }
              }}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/25 to-accent/25">
              <UserAvatar name={userName} avatar={userAvatar} size="md" />
            </div>
          )}
        </div>
      ) : (
        <div
          className={`absolute inset-0 flex items-center justify-center z-10 pointer-events-none ${
            isLocalSpeaking ? "drop-shadow-[0_0_30px_rgba(74,222,128,0.7)]" : ""
          }`}
        >
          <div className="w-28 h-28 rounded-full overflow-hidden border-2 border-white/30">
            {webrtc.localStream && hasLocalVideo ? (
              <video
                key="local-video-full"
                ref={(el) => {
                  if (el && webrtc.localStream) {
                    console.log("[DEBUG] Stream received:", webrtc.localStream)
                    console.log("[DEBUG] Video tracks:", webrtc.localStream.getVideoTracks())
                    console.log("[FIX] Attaching stream to video:", webrtc.localStream)
                    el.srcObject = webrtc.localStream
                    el.play().catch((err) => {
                      console.warn("[FIX] Autoplay blocked:", err)
                    })
                  }
                }}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/25 to-accent/25">
                <UserAvatar name={userName} avatar={userAvatar} size="lg" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Remote User Info */}
      <div className="absolute top-6 left-6 z-10">
        <Badge variant="secondary" className="bg-black/50 text-white border-0">
          {remoteName}
        </Badge>
      </div>

      <div className="absolute top-6 right-6 z-10">
        <Badge variant="secondary" className="bg-black/50 text-white border-0">
          {userName} (You)
        </Badge>
      </div>

      {/* Control Bar */}
      <audio
        ref={(el) => {
          remoteAudioRef.current = el
          if (el && remoteStream) {
            el.srcObject = remoteStream
            el.play().catch((err) => {
              console.warn("[FIX] Autoplay blocked:", err)
            })
          }
        }}
        autoPlay
        playsInline
        muted={false}
        className="hidden"
      />
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10">
        <Card className="px-6 py-4 bg-card/95 backdrop-blur-sm border-border shadow-xl">
          <div className="flex items-center gap-3">
            <Button
              variant={webrtc.isAudioEnabled ? "outline" : "destructive"}
              size="icon"
              className="w-12 h-12 rounded-full transition-all hover:scale-110"
              onClick={() => webrtc.toggleAudio(!webrtc.isAudioEnabled)}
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
              onClick={() => webrtc.toggleVideo(!webrtc.isVideoEnabled)}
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
