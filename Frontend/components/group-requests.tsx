"use client"

import React, { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

import { API_BASE_URL } from "@/lib/api"
type Req = {
  id: string
  groupId: string
  groupName: string
  sender?: { id: string; name?: string; avatar?: string } | null
  createdAt?: string
}

export default function GroupRequests({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [received, setReceived] = useState<Req[]>([])
  const [sent, setSent] = useState<Req[]>([])
  const [loading, setLoading] = useState(false)

  const fetchRequests = async () => {
    const token = localStorage.getItem("authToken")
    if (!token) return
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE_URL}/api/groups/requests`, { headers: { Authorization: `Bearer ${token}` } })
      if (!res.ok) throw new Error("Failed")
      const data = await res.json()
      setReceived(data.received || [])
      setSent(data.sent || [])
    } catch (e) {
      setReceived([])
      setSent([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (open) fetchRequests()
  }, [open])

  const action = async (url: string) => {
    const token = localStorage.getItem("authToken")
    const res = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}` } })
    if (res.ok) fetchRequests()
    else alert("Action failed")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Group Requests</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-medium">Incoming Requests <Badge className="ml-2">{received.length}</Badge></h4>
            {!received.length && <p className="text-xs text-muted-foreground">No incoming requests</p>}
            <div className="mt-2 grid gap-2">
              {received.map((r) => (
                <Card key={r.id} className="p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">{r.groupName}</div>
                      <div className="text-xs text-muted-foreground">From: {r.sender?.name || r.sender?.id}</div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => action(`${API_BASE_URL}/api/groups/requests/${r.id}/approve`)}>Approve</Button>
                      <Button size="sm" variant="destructive" onClick={() => action(`${API_BASE_URL}/api/groups/requests/${r.id}/reject`)}>Reject</Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-medium">Outgoing Requests <Badge className="ml-2">{sent.length}</Badge></h4>
            {!sent.length && <p className="text-xs text-muted-foreground">No outgoing requests</p>}
            <div className="mt-2 grid gap-2">
              {sent.map((r) => (
                <Card key={r.id} className="p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">{r.groupName}</div>
                      <div className="text-xs text-muted-foreground">Requested: {new Date(r.createdAt || "").toLocaleString()}</div>
                    </div>
                    <div>
                      <Button size="sm" variant="outline" onClick={() => action(`${API_BASE_URL}/api/groups/requests/${r.id}/cancel`)}>Cancel</Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
