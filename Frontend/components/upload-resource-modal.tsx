"use client"
import { API_BASE_URL } from "@/lib/api"
// components/upload-resource-modal.tsx

import { useState } from "react"
import { X, Loader2, Upload, CheckCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { auth } from "@/lib/firebase"

interface UploadResourceModalProps {
  open: boolean
  onClose: () => void
  subjects: string[]
  onUploaded?: (note?: any) => void
}

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8]

const SUBJECTS_MASTER = [
  "Engineering Mathematics",
  "Data Structures",
  "Algorithms",
  "DBMS",
  "Operating Systems",
  "Computer Networks",
  "Software Engineering",
  "Java Programming",
  "Python Programming",
  "Web Development",
  "React",
  "Machine Learning",
  "Artificial Intelligence",
  "Cyber Security",
  "Cloud Computing",
]
const DEPARTMENTS = [
  "Computer Engineering",
  "Information Technology",
  "Electronics",
  "Mechanical",
  "Civil",
  "AI & DS",
]


export default function UploadResourceModal({
  open,
  onClose,
  onUploaded,
}: UploadResourceModalProps) {
  const [title, setTitle] = useState("")
  const [subject, setSubject] = useState("")
  const [semester, setSemester] = useState<number | "">("")
  const [description, setDescription] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [tags, setTags] = useState("")
  const [isUploading, setIsUploading] = useState(false)
  const [uploadSuccess, setUploadSuccess] = useState(false)
  const [department, setDepartment] = useState("")
  if (!open) return null

  const resetForm = () => {
    setTitle("")
    setSubject("")
    setSemester("")
    setDescription("")
    setFile(null)
    setTags("")
    setUploadSuccess(false)
  }

  const handleUpload = async () => {
    if (!title || !subject || !semester || !department || !file) {
  alert("Please fill all required fields")
  return
}


    try {
      setIsUploading(true)

      // Send file + metadata to backend as multipart/form-data
      const formData = new FormData()
      formData.append("file", file)
      formData.append("title", title)
      formData.append("subject", subject)
      formData.append("semester", String(semester))
      formData.append("description", description)
      formData.append("department", department)
      if (tags) formData.append("tags", tags)

      // Auth
      const user = auth.currentUser
      if (!user) return
      const token = await user.getIdToken()
      const API = API_BASE_URL

      const res = await fetch(`${API}/api/resources/upload`, {
        method: "POST",
        headers: {
          Authorization: token,
        },
        body: formData,
      })

      if (!res.ok) {
        const err = await res.json()
        alert(err.message || "Upload failed")
        return
      }

      let createdNote = null
      try {
        createdNote = await res.json()
      } catch {}

      onUploaded?.(createdNote)

      setUploadSuccess(true)
    } catch (err) {
      console.error(err)
      alert("Upload error")
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
      {/* Uploading overlay */}
      {isUploading && (
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Uploading note…</p>
          </div>
        </div>
      )}

      <div className="bg-card w-full max-w-lg rounded-2xl p-8 shadow-2xl relative">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold">
            {uploadSuccess ? "Upload Complete" : "Upload Note"}
          </h2>
          <button onClick={() => { resetForm(); onClose() }}>
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* ✅ SUCCESS STATE */}
        {uploadSuccess ? (
          <div className="text-center space-y-4 py-8">
            <CheckCircle className="w-14 h-14 text-green-500 mx-auto" />
            <h3 className="text-xl font-semibold">Note uploaded successfully</h3>
            <p className="text-sm text-muted-foreground">
              Your note is now visible to users
            </p>
            <Button
              className="mt-4"
              onClick={() => {
                resetForm()
                onClose()
              }}
            >
              Close
            </Button>
          </div>
        ) : (
          /* FORM - Scrollable Container */
          <div className="max-h-[75vh] overflow-y-auto pr-2">
            <div className="space-y-5">
            <Input placeholder="Title *" value={title} onChange={(e) => setTitle(e.target.value)} />

            <select
              className="w-full bg-secondary px-3 py-2 rounded-md"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            >
              <option value="">Select Subject *</option>
              {SUBJECTS_MASTER.map((sub) => (
                <option key={sub}>{sub}</option>
              ))}
            </select>
            <select
  className="w-full bg-secondary px-3 py-2 rounded-md"
  value={department}
  onChange={(e) => setDepartment(e.target.value)}
>
  <option value="">Select Department *</option>
  {DEPARTMENTS.map((dep) => (
    <option key={dep} value={dep}>
      {dep}
    </option>
  ))}
</select>


            <select
              className="w-full bg-secondary px-3 py-2 rounded-md"
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
            >
              <option value="">Select Semester *</option>
              {SEMESTERS.map((s) => (
                <option key={s} value={s}>Semester {s}</option>
              ))}
            </select>

            <textarea
              className="w-full bg-secondary px-3 py-2 rounded-md"
              placeholder="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

            <Input
              placeholder="Tags (comma separated)"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />

            {/* Drag & Drop */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const droppedFile = e.dataTransfer.files?.[0]
                if (droppedFile) setFile(droppedFile)
              }}
              className={`border-2 border-dashed rounded-xl p-6 text-center transition
                ${file ? "border-primary bg-primary/5" : "border-muted-foreground/30 hover:border-primary/60"}
              `}
            >
              <Upload className="mx-auto mb-3 w-6 h-6 text-muted-foreground" />
              <p className="text-sm font-medium">
                {file ? file.name : "Drag & drop your file here"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                PDF, PPT, DOC
              </p>

              <input
                type="file"
                accept=".pdf,.ppt,.pptx,.doc,.docx"
                className="hidden"
                id="fileUpload"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />

              <label
                htmlFor="fileUpload"
                className="inline-block mt-3 text-sm text-primary cursor-pointer hover:underline"
              >
                Or click to browse
              </label>
            </div>

            <Button
              className="w-full h-11 text-base font-semibold"
              onClick={handleUpload}
              disabled={isUploading}
            >
              <Upload className="w-4 h-4 mr-2" />
              Upload Note
            </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
