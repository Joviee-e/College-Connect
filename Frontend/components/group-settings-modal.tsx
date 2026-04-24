"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { API_BASE_URL } from "@/lib/api"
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
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import UserAvatar from "./user-avatar"
import GroupAvatar from "./group-avatar"
import { Trash2, Upload, Link, Camera, LogOut } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

const BACKEND = API_BASE_URL

type Props = {
  open: boolean
  onClose: () => void
  groupId: string
  onUpdated?: () => void
}

export default function GroupSettingsModal({ open, onClose, groupId, onUpdated }: Props) {
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [group, setGroup] = useState<any>(null)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [isPublic, setIsPublic] = useState(true)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [members, setMembers] = useState<any[]>([])
  const [inviteCode, setInviteCode] = useState<string | null>(null)

  // Confirmation dialog state
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null)
  const [confirmExit, setConfirmExit] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()
  const router = useRouter()

  // Derive current user uid from localStorage
  const currentUid = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}").uid || ""
    } catch {
      return ""
    }
  })()

  // Is current user an admin of this group?
  const isAdmin = Array.isArray(group?.admins) && group.admins.includes(currentUid)

  useEffect(() => {
    if (!open) return
    fetchGroup()
  }, [open, groupId])

  const fetchGroup = async () => {
    setLoading(true)
    const token = localStorage.getItem("authToken")
    try {
      const res = await fetch(`${BACKEND}/api/groups/${groupId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error("Failed to load group")
      const data = await res.json()
      setGroup(data)
      setName(data.name || "")
      setDescription(data.description || "")
      setIsPublic(data.isPublic ?? true)
      setMembers(data.members || [])
      setPreviewUrl(null)
      setAvatarFile(null)
    } catch (err) {
      console.error(err)
      toast({ title: "Error", description: "Failed to load group", variant: "destructive" })
      onClose()
    } finally {
      setLoading(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handleUploadAvatar = async () => {
    if (!avatarFile) return
    const token = localStorage.getItem("authToken")
    if (!token) {
      toast({ title: "Error", description: "Missing auth token", variant: "destructive" })
      return
    }
    const form = new FormData()
    form.append("file", avatarFile)
    setUploading(true)
    try {
      const res = await fetch(`${BACKEND}/api/groups/${groupId}/avatar`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      })
      if (!res.ok) throw await res.json()
      const data = await res.json()
      toast({ title: "Avatar uploaded ✅" })
      setGroup((g: any) => ({ ...g, icon: data.icon || g?.icon }))
      setAvatarFile(null)
      setPreviewUrl(null)
      if (fileInputRef.current) fileInputRef.current.value = ""
      onUpdated?.()
      fetchGroup()
    } catch (err: any) {
      toast({ title: "Error", description: err?.error || "Upload failed", variant: "destructive" })
    } finally {
      setUploading(false)
    }
  }

  const handleSaveSettings = async () => {
    const token = localStorage.getItem("authToken")
    setSaving(true)
    try {
      const res = await fetch(`${BACKEND}/api/groups/${groupId}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name, description, isPublic }),
      })
      if (!res.ok) throw await res.json()
      toast({ title: "Settings saved ✅" })
      onUpdated?.()
    } catch (err: any) {
      toast({ title: "Error", description: err?.message || "Failed to update settings", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  // Called after admin confirms removal
  const confirmRemoveMember = async () => {
    if (!confirmRemoveId) return
    const userId = confirmRemoveId
    setConfirmRemoveId(null)
    const token = localStorage.getItem("authToken")
    try {
      const res = await fetch(`${BACKEND}/api/groups/${groupId}/members/remove`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId }),
      })
      if (!res.ok) throw await res.json()
      setMembers((prev) => prev.filter((m) => m.id !== userId))
      toast({ title: "Member removed" })
      onUpdated?.()
    } catch (err: any) {
      toast({ title: "Error", description: err?.error || "Failed to remove member", variant: "destructive" })
    }
  }

  // Exit group — for non-admin members
  const confirmExitGroup = async () => {
    setConfirmExit(false)
    const token = localStorage.getItem("authToken")
    try {
      const res = await fetch(`${BACKEND}/api/groups/${groupId}/members/remove`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: currentUid }),
      })
      if (!res.ok) throw await res.json()
      toast({ title: "You have left the group" })
      onClose()
      router.push("/groups")
    } catch (err: any) {
      toast({ title: "Error", description: err?.error || "Failed to exit group", variant: "destructive" })
    }
  }

  const handleGenerateInvite = async () => {
    const token = localStorage.getItem("authToken")
    try {
      const res = await fetch(`${BACKEND}/api/groups/${groupId}/invite/generate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw await res.json()
      const data = await res.json()
      setInviteCode(data.inviteCode)
      try {
        const full = `${window.location.origin}/groups/invite/${data.inviteCode}`
        await navigator.clipboard.writeText(full)
        toast({ title: "Invite generated", description: "Link copied to clipboard" })
      } catch {
        toast({ title: "Invite generated" })
      }
    } catch (err: any) {
      toast({ title: "Error", description: err?.error || "Failed to generate invite", variant: "destructive" })
    }
  }

  return (
    <>
      {/* ── Main Settings Dialog ── */}
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Group Settings</DialogTitle>
          </DialogHeader>

          {loading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Loading...</div>
          ) : (
            <div className="space-y-6 py-2">

              {/* ── Avatar Section ── */}
              <div className="space-y-3">
                <p className="text-sm font-semibold">Group Avatar</p>
                <div className="flex items-center gap-5">
                  {/* Avatar preview — clickable only for admins */}
                  <div
                    className={`relative ${isAdmin ? "group cursor-pointer" : ""}`}
                    onClick={() => isAdmin && fileInputRef.current?.click()}
                  >
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt="Group avatar preview"
                        className="w-20 h-20 rounded-full object-cover border-2 border-border"
                      />
                    ) : (
                      <GroupAvatar
                        icon={group?.icon}
                        name={group?.name || "Group"}
                        size="xl"
                      />
                    )}
                    {isAdmin && (
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 rounded-full flex items-center justify-center transition-opacity">
                        <Camera className="w-6 h-6 text-white" />
                      </div>
                    )}
                  </div>

                  {/* Upload controls — admin only */}
                  {isAdmin && (
                    <div className="flex flex-col gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileChange}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        Choose Image
                      </Button>
                      {avatarFile && (
                        <Button size="sm" onClick={handleUploadAvatar} disabled={uploading}>
                          {uploading ? "Uploading..." : "Upload Selected"}
                        </Button>
                      )}
                      {avatarFile && (
                        <p className="text-xs text-muted-foreground truncate max-w-[160px]">
                          {avatarFile.name}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* ── General Info ── */}
              <div className="space-y-3">
                <p className="text-sm font-semibold">General</p>
                <div>
                  <label className="text-xs text-muted-foreground">Group Name</label>
                  {isAdmin ? (
                    <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
                  ) : (
                    <p className="mt-1 text-sm">{name}</p>
                  )}
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Description</label>
                  {isAdmin ? (
                    <Input value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1" />
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">{description || "No description set."}</p>
                  )}
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <Switch checked={isPublic} onCheckedChange={(val) => setIsPublic(Boolean(val))} />
                    <span className="text-sm">Public group</span>
                  </div>
                )}
              </div>

              {/* ── Members ── */}
              <div className="space-y-2">
                <p className="text-sm font-semibold">Members ({members.length})</p>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {members.map((m) => {
                    const isSelf = m.id === currentUid
                    const isGroupAdmin = Array.isArray(group?.admins) && group.admins.includes(m.id)
                    // Admin can remove anyone except themselves
                    const canRemove = isAdmin && !isSelf
                    return (
                      <div key={m.id} className="flex items-center gap-3 p-2 rounded-lg border">
                        <UserAvatar name={m.name || "?"} avatar={m.avatar} size="sm" />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm truncate">
                            {m.name}
                            {isSelf && (
                              <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground flex items-center gap-1">
                            {m.role}
                            {isGroupAdmin && (
                              <span className="ml-1 px-1.5 py-0.5 bg-primary/10 text-primary rounded text-[10px] font-medium">
                                Admin
                              </span>
                            )}
                          </div>
                        </div>
                        {canRemove && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setConfirmRemoveId(m.id)}
                            title="Remove member"
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* ── Share (admin only) ── */}
              {isAdmin && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold">Share</p>
                  <div className="flex items-center gap-3 flex-wrap">
                    <Button onClick={handleGenerateInvite} variant="outline" size="sm">
                      <Link className="w-4 h-4 mr-2" /> Generate Invite Link
                    </Button>
                    {inviteCode && (
                      <span className="text-xs text-primary break-all">
                        {`${window.location.origin}/groups/invite/${inviteCode}`}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* ── Footer ── */}
              <div className="flex justify-between items-center pt-2 border-t gap-2">
                {/* Non-admin gets Exit Group */}
                {!isAdmin && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setConfirmExit(true)}
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Exit Group
                  </Button>
                )}
                <div className="flex gap-2 ml-auto">
                  <Button variant="ghost" onClick={onClose}>Cancel</Button>
                  {isAdmin && (
                    <Button onClick={handleSaveSettings} disabled={saving}>
                      {saving ? "Saving..." : "Save Changes"}
                    </Button>
                  )}
                </div>
              </div>

            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Confirm Remove Member ── */}
      <AlertDialog open={!!confirmRemoveId} onOpenChange={(o) => { if (!o) setConfirmRemoveId(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this member from the group? They will lose access immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={confirmRemoveMember}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Confirm Exit Group ── */}
      <AlertDialog open={confirmExit} onOpenChange={setConfirmExit}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Exit Group</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to exit this group? You will no longer have access to its messages.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={confirmExitGroup}
            >
              Exit Group
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
