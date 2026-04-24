"use client"

import { useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { Sparkles, X, Upload, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import { API_BASE_URL } from "@/lib/api"
export default function AIWidget() {
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()
  const isDms = pathname?.startsWith("/dms")
  const [question, setQuestion] = useState("")
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; content: string }>>([])
  const [isAsking, setIsAsking] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const closedPosition = isDms ? "bottom-20 sm:bottom-24" : "bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-6"

  const handleAsk = async () => {
    if (!question.trim()) return

    const userMessage = { role: "user" as const, content: question }
    setMessages((prev) => [...prev, userMessage])
    const prompt = question
    setQuestion("")
    setIsAsking(true)

    try {
      const res = await fetch(`${API_BASE_URL}/api/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || "AI request failed")
      }

      const replyText = data.reply || "No response."
      const sourceText = data.source ? ` (${data.source})` : ""
      setMessages((prev) => [...prev, { role: "assistant", content: replyText + sourceText }])
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `AI error: ${error instanceof Error ? error.message : "Request failed"}`,
        },
      ])
    } finally {
      setIsAsking(false)
    }
  }

  const handleUploadClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setIsUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)

      const res = await fetch(`${API_BASE_URL}/api/ai/upload`, {
        method: "POST",
        body: formData,
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || "Upload failed")
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Document uploaded successfully. Ask questions about it.",
        },
      ])
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Upload error: ${error instanceof Error ? error.message : "Request failed"}`,
        },
      ])
    } finally {
      if (event.target) event.target.value = ""
      setIsUploading(false)
    }
  }

  return (
    <>
      {!isOpen && (
        <div className={`fixed ${closedPosition} right-4 sm:right-6 z-50 group`}>
          <Button
            onClick={() => setIsOpen(true)}
            className="h-12 w-12 sm:h-14 sm:w-14 group-hover:w-[170px] sm:group-hover:w-[180px] overflow-hidden rounded-full bg-primary hover:bg-primary/90 shadow-lg transition-all duration-200 ease-in-out justify-start px-3 sm:px-4"
          >
            <Sparkles className="w-5 h-5 shrink-0" />
            <span className="ml-2 sm:ml-3 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 text-xs sm:text-sm">
              AI Assistant
            </span>
          </Button>
        </div>
      )}

      {isOpen && (
        <div className={`fixed ${closedPosition} right-2 sm:right-6 w-[calc(100vw-1rem)] max-w-md sm:w-96 h-[min(72vh,600px)] bg-card border border-border rounded-lg shadow-2xl z-50 flex flex-col slide-in`}>
          <div className="p-4 border-b border-border flex items-center justify-between bg-primary text-primary-foreground rounded-t-lg">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5" />
              <h3 className="font-semibold">AI Study Assistant</h3>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsOpen(false)}
              className="text-primary-foreground hover:bg-primary-foreground/20"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="text-center text-muted-foreground text-sm py-8">
                <Sparkles className="w-12 h-12 mx-auto mb-3 text-primary" />
                <p className="mb-2">Upload a document or ask a question</p>
                <p className="text-xs">I can help summarize notes and answer questions</p>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground ml-8"
                      : "bg-secondary text-secondary-foreground mr-8"
                  }`}
                >
                  <p className="text-sm leading-relaxed">{msg.content}</p>
                </div>
              ))
            )}
          </div>

          <div className="p-4 border-t border-border space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.txt,.docx"
              onChange={handleFileSelected}
            />
            <Button variant="outline" className="w-full bg-transparent" size="sm" onClick={handleUploadClick} disabled={isUploading}>
              <Upload className="w-4 h-4 mr-2" />
              {isUploading ? "Uploading..." : "Upload Document"}
            </Button>
            <div className="flex gap-2">
              <Input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAsk()}
                placeholder="Ask a question..."
                className="flex-1 bg-secondary border-0"
                disabled={isAsking}
              />
              <Button onClick={handleAsk} size="icon" className="flex-shrink-0" disabled={isAsking}>
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
