"use client"
//app/note/[id]/page.tsx



import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import LeftNav from "@/components/left-nav"
import { files } from "@/lib/dummy-data"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ArrowLeft, Download, Sparkles, FileText, User, Calendar, HardDrive } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export default function NotePage() {
  const params = useParams()
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [showSummary, setShowSummary] = useState(false)
  const [summary, setSummary] = useState("")

  const file = files.find((f) => f.id === params.id)

  useEffect(() => {
    setMounted(true)
    const user = localStorage.getItem("user")
    if (!user) {
      router.push("/login")
    }
  }, [router])

  const handleSummarize = () => {
    // Simulate AI summary generation
    setSummary(
      "This document covers key concepts in computer science including data structures, algorithms, and complexity analysis. The main topics include: arrays, linked lists, trees, graphs, sorting algorithms, and Big O notation. Important takeaways emphasize the trade-offs between time and space complexity when choosing appropriate data structures for specific problems.",
    )
    setShowSummary(true)
  }

  if (!mounted) {
    return null
  }

  if (!file) {
    return <div>File not found</div>
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date)
  }

  return (
    <div className="h-screen flex bg-background">
 

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="h-14 border-b border-border flex items-center px-6 bg-card gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="flex-shrink-0">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-semibold text-card-foreground truncate">{file.name}</h1>
        </div>

        <div className="flex-1 overflow-y-auto p-8">
          <div className="max-w-4xl mx-auto space-y-6">
            <Card className="p-6 bg-card border-border">
              <div className="flex items-start gap-6">
                <div className="w-20 h-20 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0">
                  <FileText className="w-10 h-10 text-primary" />
                </div>
                <div className="flex-1">
                  <h2 className="text-2xl font-bold text-card-foreground mb-4">{file.name}</h2>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <User className="w-4 h-4" />
                      <span>Uploaded by {file.uploadedBy}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="w-4 h-4" />
                      <span>{formatDate(file.uploadedAt)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <HardDrive className="w-4 h-4" />
                      <span>{file.size}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <FileText className="w-4 h-4" />
                      <span className="uppercase">{file.type}</span>
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            <div className="flex gap-3">
              <Button onClick={handleSummarize} className="bg-primary hover:bg-primary/90">
                <Sparkles className="w-4 h-4 mr-2" />
                Summarize with AI
              </Button>
              <Button variant="outline">
                <Download className="w-4 h-4 mr-2" />
                Download
              </Button>
            </div>

            <Card className="p-8 bg-card border-border">
              <h3 className="text-lg font-semibold text-card-foreground mb-4">Document Preview</h3>
              <div className="aspect-[8.5/11] bg-secondary rounded-lg flex items-center justify-center">
                <div className="text-center text-muted-foreground">
                  <FileText className="w-16 h-16 mx-auto mb-3" />
                  <p className="text-sm">Document preview not available</p>
                  <p className="text-xs mt-1">Download to view full content</p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>

      <Dialog open={showSummary} onOpenChange={setShowSummary}>
        <DialogContent className="bg-card border-border max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-card-foreground">
              <Sparkles className="w-5 h-5 text-primary" />
              AI Summary
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-card-foreground leading-relaxed">{summary}</p>
            <div className="flex gap-2">
              <Button onClick={() => setShowSummary(false)} className="bg-primary hover:bg-primary/90">
                Close
              </Button>
              <Button variant="outline">Ask Follow-up Question</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
