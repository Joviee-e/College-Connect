"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { X, Upload, Moon, Sun, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card } from "@/components/ui/card"
import UserAvatar from "./user-avatar"
import { useTheme } from "./theme-provider"
import { useAuth } from "@/hooks/use-auth"
import AvatarSelector from "./avatar-selector"
import { EmailAuthProvider, reauthenticateWithCredential, signOut, updatePassword } from "firebase/auth"
import { auth } from "@/services/firebase"

import { API_BASE_URL } from "@/lib/api"
interface SettingsPanelProps {
  onClose: () => void
}

export default function SettingsPanel({ onClose }: SettingsPanelProps) {
  const router = useRouter()
  const { theme, toggleTheme } = useTheme()
  const { user } = useAuth()
  const API = API_BASE_URL
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState("")
  const [saveError, setSaveError] = useState("")
  const [saveSuccess, setSaveSuccess] = useState("")
  const [showAvatarSelector, setShowAvatarSelector] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    username: "",
    college: "",
    bio: "",
    avatar: "",
    currentPassword: "",
    newPassword: "",
  })

  // Fetch user data from Firestore
  useEffect(() => {
    const fetchUserData = async () => {
      if (!user?.uid) {
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setLoadError("")
        const token = await user.getIdToken()
        const res = await fetch(`${API}/api/user/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (!res.ok) {
          throw new Error("Unable to fetch profile")
        }

        const userData = await res.json()
        setFormData({
          name: userData.name || user.displayName || "",
          username: userData.username || userData.email || "",
          college: userData.college || "",
          bio: userData.bio || "",
          avatar: userData.avatar || userData.photoURL || user.photoURL || "",
          currentPassword: "",
          newPassword: "",
        })
      } catch (error) {
        console.error("Error fetching user data:", error)
        setLoadError("Could not refresh profile. Showing available data.")

        // Graceful fallback using cached/auth data
        let localUser: any = {}
        try {
          const raw = localStorage.getItem("user")
          localUser = raw ? JSON.parse(raw) : {}
        } catch {}

        setFormData({
          name: localUser.name || user.displayName || "",
          username: localUser.username || localUser.email || "",
          college: localUser.college || "",
          bio: localUser.bio || "",
          avatar: localUser.avatar || user.photoURL || "",
          currentPassword: "",
          newPassword: "",
        })
      } finally {
        setLoading(false)
      }
    }

    fetchUserData()
  }, [user])

  const getPasswordValidationError = (password: string): string | null => {
    if (password.length < 8) return "New password must be at least 8 characters long."
    if (!/[A-Z]/.test(password)) return "New password must include at least one uppercase letter."
    if (!/[a-z]/.test(password)) return "New password must include at least one lowercase letter."
    if (!/[0-9]/.test(password)) return "New password must include at least one number."
    return null
  }

  const mapPasswordUpdateError = (error: any): string => {
    const code = error?.code
    switch (code) {
      case "auth/wrong-password":
      case "auth/invalid-credential":
        return "Current password is incorrect."
      case "auth/weak-password":
        return "New password is too weak. Use at least 8 characters."
      case "auth/requires-recent-login":
        return "For security, please log in again and retry changing your password."
      case "auth/user-disabled":
        return "This account is disabled. Contact support."
      default:
        return error?.message || "Failed to update password."
    }
  }

  const handleSave = async () => {
    if (!user?.uid) {
      setSaveError("You must be logged in to save changes.")
      return
    }

    try {
      setSaving(true)
      setSaveError("")
      setSaveSuccess("")

      const currentPassword = formData.currentPassword.trim()
      const newPassword = formData.newPassword.trim()
      const wantsPasswordChange = Boolean(currentPassword || newPassword)

      if (wantsPasswordChange) {
        if (!currentPassword || !newPassword) {
          throw new Error("Please enter both current password and new password.")
        }
        if (!user.email) {
          throw new Error("Unable to change password because this account has no email.")
        }
        if (currentPassword === newPassword) {
          throw new Error("New password must be different from current password.")
        }
        const passwordValidationError = getPasswordValidationError(newPassword)
        if (passwordValidationError) {
          throw new Error(passwordValidationError)
        }

        try {
          const credential = EmailAuthProvider.credential(user.email, currentPassword)
          await reauthenticateWithCredential(user, credential)
          await updatePassword(user, newPassword)
          await user.getIdToken(true)
        } catch (error: any) {
          throw new Error(mapPasswordUpdateError(error))
        }
      }

      const token = await user.getIdToken(true)
      const res = await fetch(`${API}/api/user/profile`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formData.name,
          username: formData.username,
          college: formData.college,
          bio: formData.bio,
          avatar: formData.avatar,
        }),
      })

      if (!res.ok) {
        const payload = await res.json().catch(() => ({}))
        throw new Error(payload.error || payload.message || "Failed to save changes")
      }

      const updatedProfile = await res.json()
      const existing = (() => {
        try {
          const raw = localStorage.getItem("user")
          return raw ? JSON.parse(raw) : {}
        } catch {
          return {}
        }
      })()
      const merged = {
        ...existing,
        ...updatedProfile,
        name: formData.name,
        username: formData.username,
        college: formData.college,
        bio: formData.bio,
        avatar: formData.avatar,
      }

      localStorage.setItem("user", JSON.stringify(merged))
      window.dispatchEvent(new CustomEvent("user-profile-updated", { detail: merged }))

      if (wantsPasswordChange) {
        setSaveSuccess("Password updated successfully. Redirecting to login...")
        setFormData((prev) => ({
          ...prev,
          currentPassword: "",
          newPassword: "",
        }))
        await signOut(auth)
        localStorage.removeItem("authToken")
        localStorage.removeItem("user")
        localStorage.removeItem("username")
        localStorage.removeItem("adminMode")
        document.cookie = "authToken=; path=/; max-age=0; SameSite=Lax"
        document.cookie = "userRole=; path=/; max-age=0; SameSite=Lax"
        document.cookie = "profileComplete=; path=/; max-age=0; SameSite=Lax"
        router.push("/login?reason=password-updated")
        return
      }

      setSaveSuccess("Settings saved successfully.")
      onClose()
    } catch (error: any) {
      console.error("Error saving settings:", error)
      setSaveError(error.message || "Unknown error")
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Check file size (max 500KB)
    if (file.size > 500 * 1024) {
      alert("Avatar image must be less than 500KB")
      return
    }

    try {
      // Convert to base64
      const reader = new FileReader()
      reader.onload = () => {
        setFormData({ ...formData, avatar: reader.result as string })
      }
      reader.readAsDataURL(file)
    } catch (error) {
      console.error("Error uploading avatar:", error)
      alert("Failed to upload avatar")
    }
  }

  if (loading) {
    return (
      <>
        <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />
        <div className="fixed right-0 top-0 h-full w-full md:w-[480px] bg-card border-l border-border z-50 slide-in-right overflow-y-auto">
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />
      <div className="fixed right-0 top-0 h-full w-full md:w-[480px] bg-card border-l border-border z-50 slide-in-right overflow-y-auto">
        <div className="sticky top-0 bg-card border-b border-border p-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-card-foreground">User Settings</h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="p-6 space-y-6">
          {loadError ? <p className="text-sm text-muted-foreground">{loadError}</p> : null}
          {saveError ? <p className="text-sm text-red-500">Failed to save settings: {saveError}</p> : null}
          {saveSuccess ? <p className="text-sm text-green-600">{saveSuccess}</p> : null}

          <Card className="p-6 bg-muted/50">
            <div className="flex flex-col items-center gap-4 mb-4">
              <UserAvatar name={formData.name} avatar={formData.avatar} size="xl" className="w-24 h-24" />
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowAvatarSelector(true)}>
                  Choose Avatar
                </Button>
                <Button variant="outline" size="sm" onClick={() => document.getElementById('avatar-upload')?.click()}>
                  <Upload className="w-4 h-4 mr-2" />
                  Upload Photo
                </Button>
              </div>
              <input
                id="avatar-upload"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
              />
            </div>
          </Card>

          <div className="space-y-4">
            <div>
              <Label htmlFor="name">Display Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                className="mt-1"
                placeholder="@username"
              />
            </div>

            <div>
              <Label htmlFor="college">College/University</Label>
              <Input
                id="college"
                value={formData.college}
                onChange={(e) => setFormData({ ...formData, college: e.target.value })}
                className="mt-1"
                placeholder="e.g., MIT, Stanford"
              />
            </div>

            <div>
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                className="mt-1 resize-none"
                rows={3}
                placeholder="Tell us about yourself..."
              />
            </div>
          </div>

          <Card className="p-4 bg-muted/50">
            <h3 className="font-semibold mb-3 text-card-foreground">Appearance</h3>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-card-foreground">Theme</p>
                <p className="text-xs text-muted-foreground">Switch between light and dark mode</p>
              </div>
              <Button variant="outline" size="icon" onClick={toggleTheme}>
                {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </Button>
            </div>
          </Card>

          <div className="space-y-4">
            <h3 className="font-semibold text-card-foreground">Change Password</h3>
            <div>
              <Label htmlFor="currentPassword">Current Password</Label>
              <Input
                id="currentPassword"
                type="password"
                value={formData.currentPassword}
                onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })}
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                type="password"
                value={formData.newPassword}
                onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                className="mt-1"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              onClick={handleSave}
              className="flex-1 bg-primary hover:bg-primary/90"
              disabled={saving}
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
            <Button variant="outline" onClick={onClose} className="flex-1 bg-transparent" disabled={saving}>
              Cancel
            </Button>
          </div>
        </div>
      </div>

      <AvatarSelector
        open={showAvatarSelector}
        onOpenChange={setShowAvatarSelector}
        onSelect={(avatar) => setFormData({ ...formData, avatar })}
        currentAvatar={formData.avatar}
      />
    </>
  )
}
