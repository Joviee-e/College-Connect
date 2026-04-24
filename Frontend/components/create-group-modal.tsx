"use client"

import { useState } from "react"
import { API_BASE_URL } from "@/lib/api"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"

type Props = {
  open: boolean
  onClose: () => void
  onCreated: () => void
}

export default function CreateGroupModal({ open, onClose, onCreated }: Props) {
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [inviteLink, setInviteLink] = useState("")
  const [isPublic, setIsPublic] = useState(true)
  const [loading, setLoading] = useState(false)
  const [joining, setJoining] = useState(false)

  const handleCreate = async () => {
    if (!name.trim()) return

    setLoading(true)
    const token = localStorage.getItem("authToken")

    try {
      await fetch(`${API_BASE_URL}/api/groups/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          description,
          isPublic,
          inviteLink, // Add inviteLink to payload
        }),
      })

      onCreated()
      onClose()
      setName("")
      setDescription("")
      setInviteLink("")
      setIsPublic(true)
      setJoining(false)
    } catch (err) {
      console.error("Failed to create group", err)
    } finally {
      setLoading(false)
    }
  }

  const handleJoin = async () => {
    if (!inviteLink.trim()) return;
    setJoining(true);
    const token = localStorage.getItem("authToken");
    // Extract invite code from inviteLink
    let inviteCode = "";
    try {
      // Accepts: https://yourapp.com/groups/invite/<code>, /groups/invite/<code>, or just the code
      // Remove protocol and domain, then split by '/' and take last part
      let cleaned = inviteLink.trim();
      if (cleaned.includes("/")) {
        const parts = cleaned.split("/");
        inviteCode = parts[parts.length - 1];
      } else {
        inviteCode = cleaned;
      }
      // Validate inviteCode: must be alphanumeric, dash, underscore (4-15 chars typical)
      if (!/^[a-zA-Z0-9_-]{4,}$/.test(inviteCode)) throw new Error("Invalid invite code format");
      
      // Join the group using the invite code endpoint
      const res = await fetch(`${API_BASE_URL}/api/groups/invite/${inviteCode}/join`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || errData.message || "Failed to join group");
      }
      
      const responseData = await res.json();
      console.log("Successfully joined group:", responseData);
      
      // Successfully joined - now refresh the list
      onCreated();
      
      // Close modal and reset form
      setName("");
      setDescription("");
      setInviteLink("");
      setIsPublic(true);
      onClose();
    } catch (err) {
      console.error("Failed to join group:", err);
      alert(`Error joining group: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setJoining(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create a Group</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {inviteLink.trim() ? (
            <div className="space-y-1">
              <Label>Invite Link</Label>
              <Input
                placeholder="Paste invite link here"
                value={inviteLink}
                onChange={(e) => setInviteLink(e.target.value)}
                disabled={joining}
              />
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <Label>Group Name</Label>
                <Input
                  placeholder="e.g. CS101 Study Group"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label>Description</Label>
                <Textarea
                  placeholder="What is this group about?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label>Invite Link</Label>
                <Input
                  placeholder="Paste invite link here"
                  value={inviteLink}
                  onChange={(e) => setInviteLink(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="font-medium text-sm">Public Group</p>
                  <p className="text-xs text-muted-foreground">
                    Anyone can discover and request to join
                  </p>
                </div>
                <Switch checked={isPublic} onCheckedChange={setIsPublic} />
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          {inviteLink.trim() ? (
            <Button onClick={handleJoin} disabled={joining || !inviteLink.trim()}>
              {joining ? "Joining..." : "Join Group"}
            </Button>
          ) : (
            <Button onClick={handleCreate} disabled={loading || !name.trim()}>
              {loading ? "Creating..." : "Create Group"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
