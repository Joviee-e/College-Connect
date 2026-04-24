"use client"

import { useEffect, useState } from "react"
import { Download, Eye, FileText, FileSpreadsheet, Presentation } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { auth } from "@/services/firebase"

import { API_BASE_URL } from "@/lib/api"
type GroupFile = {
  id: string
  name: string
  type?: string
  url: string
  uploadedBy?: string
  uploadedAt?: string
}

export default function FilesTab({ groupId }: { groupId: string }) {
  const [files, setFiles] = useState<GroupFile[]>([])
  const [loading, setLoading] = useState(true)

  const getFileIcon = (type: string) => {
    switch (type) {
      case "pdf":
        return <FileText className="w-8 h-8 text-destructive" />
      case "docx":
        return <FileText className="w-8 h-8 text-accent" />
      case "pptx":
        return <Presentation className="w-8 h-8 text-primary" />
      default:
        return <FileSpreadsheet className="w-8 h-8 text-muted-foreground" />
    }
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date)
  }

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      const user = auth.currentUser
      if (!user) {
        setFiles([])
        setLoading(false)
        return
      }
      const token = await user.getIdToken()
      const API = API_BASE_URL
      const res = await fetch(`${API}/api/groups/${groupId}/files`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        setFiles([])
        setLoading(false)
        return
      }
      const data = await res.json()
      setFiles(data.files || [])
      setLoading(false)
    }

    if (groupId) load()
  }, [groupId])

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-background">
      <div className="mb-6">
        <h2 className="text-2xl font-semibold text-foreground mb-2">Shared Files</h2>
        <p className="text-sm text-muted-foreground">Documents and resources shared by group members</p>
      </div>

      {loading ? (
        <div className="text-sm text-muted-foreground">Loading files...</div>
      ) : files.length === 0 ? (
        <div className="text-sm text-muted-foreground">No files shared yet.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {files.map((file) => {
            const uploadedAt = file.uploadedAt ? new Date(file.uploadedAt) : null
            return (
              <Card key={file.id} className="p-4 hover:shadow-lg transition-shadow cursor-pointer bg-card border-border">
                <div className="flex items-start gap-3 mb-3">
                  <div className="flex-shrink-0">{getFileIcon((file.type || "").toLowerCase())}</div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-sm text-card-foreground truncate mb-1">{file.name}</h3>
                    <p className="text-xs text-muted-foreground">{file.type || "file"}</p>
                  </div>
                </div>

                <div className="text-xs text-muted-foreground mb-3">
                  <div>Uploaded by {file.uploadedBy || "Member"}</div>
                  <div>{uploadedAt ? formatDate(uploadedAt) : "-"}</div>
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 text-xs bg-transparent"
                    onClick={() => window.open(file.url, "_blank")}
                  >
                    <Eye className="w-3 h-3 mr-1" />
                    Preview
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 text-xs bg-transparent"
                    onClick={() => window.open(file.url, "_blank")}
                  >
                    <Download className="w-3 h-3 mr-1" />
                    Download
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
