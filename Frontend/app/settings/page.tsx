"use client"
//app/settings/page.tsx

import SettingsPanel from "@/components/settings-panel"

export default function SettingsPage() {
  return <SettingsPanel onClose={() => {}} />
}





























/*

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import LeftNav from "@/components/left-nav"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useTheme } from "@/components/theme-provider"

export default function SettingsPage() {
  const router = useRouter()
  const { theme, toggleTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [username, setUsername] = useState("")

  useEffect(() => {
    setMounted(true)
    const stored = localStorage.getItem("username")
    if (!stored) {
      router.push("/login")
    } else {
      setUsername(stored)
    }
  }, [router])

  if (!mounted) {
    return null
  }

  return (
    <div className="h-screen flex bg-background">
 

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto p-8">
          <h1 className="text-3xl font-bold text-foreground mb-8">Settings</h1>

          <div className="space-y-6">
            <Card className="p-6 bg-card border-border">
              <h2 className="text-xl font-semibold text-card-foreground mb-4">Profile</h2>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="username" className="text-card-foreground">
                    Username
                  </Label>
                  <Input
                    id="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="mt-2 bg-secondary border-0"
                  />
                </div>
                <Button className="bg-primary hover:bg-primary/90">Save Changes</Button>
              </div>
            </Card>

            <Card className="p-6 bg-card border-border">
              <h2 className="text-xl font-semibold text-card-foreground mb-4">Appearance</h2>
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-card-foreground">Dark Mode</Label>
                  <p className="text-sm text-muted-foreground mt-1">Toggle between light and dark themes</p>
                </div>
                <Switch checked={theme === "dark"} onCheckedChange={toggleTheme} />
              </div>
            </Card>

            <Card className="p-6 bg-card border-border">
              <h2 className="text-xl font-semibold text-card-foreground mb-4">Notifications</h2>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-card-foreground">Message Notifications</Label>
                    <p className="text-sm text-muted-foreground mt-1">Get notified when you receive new messages</p>
                  </div>
                  <Switch defaultChecked />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-card-foreground">File Upload Notifications</Label>
                    <p className="text-sm text-muted-foreground mt-1">Get notified when files are shared</p>
                  </div>
                  <Switch defaultChecked />
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
*/
