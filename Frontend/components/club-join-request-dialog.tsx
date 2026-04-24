"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Loader2, AlertCircle, CheckCircle } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"

interface ClubJoinRequestDialogProps {
  clubId: string
  clubName: string
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export default function ClubJoinRequestDialog({
  clubId,
  clubName,
  isOpen,
  onClose,
  onSuccess,
}: ClubJoinRequestDialogProps) {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)

  const handleRequest = async () => {
    setError("")
    setSuccess(false)
    setLoading(true)

    try {
      const token = await user?.getIdToken()
      const res = await fetch(`/api/clubs/${clubId}/request-join`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Failed to send join request")
      }

      setSuccess(true)
      onSuccess?.()

      setTimeout(() => {
        onClose()
        setSuccess(false)
      }, 1500)
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Request to Join Club</DialogTitle>
          <DialogDescription>
            Send a join request to <span className="font-medium">{clubName}</span>. The club head will review your request.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {error && (
            <div className="flex gap-2 p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-700">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex gap-2 p-3 bg-green-50 border border-green-200 rounded-md text-sm text-green-700">
              <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>Request sent successfully!</span>
            </div>
          )}

          <p className="text-sm text-muted-foreground">
            You will receive a notification once the club head responds to your request.
          </p>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button onClick={handleRequest} disabled={loading || success}>
            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {success ? "Request Sent!" : "Send Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
