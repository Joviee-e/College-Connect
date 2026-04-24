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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Loader2, AlertCircle } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { API_BASE_URL } from "@/lib/api"

interface ClassTeacherSetupModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export default function ClassTeacherSetupModal({
  isOpen,
  onClose,
  onSuccess,
}: ClassTeacherSetupModalProps) {
  const { user } = useAuth()
  const [isClassTeacher, setIsClassTeacher] = useState(false)
  const [department, setDepartment] = useState("")
  const [year, setYear] = useState("")
  const [division, setDivision] = useState("")
  const [semester, setSemester] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const DEPARTMENTS = ["COMP", "IT", "MECH", "ELEC", "ENTC", "CIVIL"]
  const YEARS = ["FE", "SE", "TE", "BE"]
  const DIVISIONS = ["A", "B", "C"]
  const SEMESTERS = ["1", "2", "3", "4", "5", "6", "7", "8"]

  const handleSave = async () => {
    setError("")

    if (isClassTeacher) {
      if (!department || !year || !division) {
        setError("Please fill in all required fields")
        return
      }
    }

    setLoading(true)

    try {
      const token = await user?.getIdToken()
      const res = await fetch(`${API_BASE_URL}/api/teacher/class-teacher/setup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          isClassTeacher,
          department: isClassTeacher ? department : "",
          year: isClassTeacher ? year : "",
          division: isClassTeacher ? division : "",
          semester: isClassTeacher ? semester : "",
        }),
      })

      if (!res.ok) {
        const text = await res.text()
        let err: any = {}
        try {
          err = JSON.parse(text)
        } catch {
          err = { error: text || "Failed to save class teacher setup" }
        }
        throw new Error(err.error || "Failed to save class teacher setup")
      }

      onSuccess?.()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Class Teacher Setup</DialogTitle>
          <DialogDescription>
            Configure whether you are a class teacher and assign class details.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Class Teacher Toggle */}
          <div className="space-y-3">
            <Label htmlFor="is-class-teacher">Role</Label>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="role"
                  checked={!isClassTeacher}
                  onChange={() => setIsClassTeacher(false)}
                  className="w-4 h-4"
                />
                <span>Regular Teacher</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="role"
                  checked={isClassTeacher}
                  onChange={() => setIsClassTeacher(true)}
                  className="w-4 h-4"
                />
                <span>Class Teacher</span>
              </label>
            </div>
          </div>

          {/* Class Details (only show if class teacher) */}
          {isClassTeacher && (
            <>
              {/* Department */}
              <div className="space-y-2">
                <Label htmlFor="department">
                  Department <span className="text-red-500">*</span>
                </Label>
                <Select value={department} onValueChange={setDepartment}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    {DEPARTMENTS.map((dept) => (
                      <SelectItem key={dept} value={dept}>
                        {dept}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Year */}
              <div className="space-y-2">
                <Label htmlFor="year">
                  Year <span className="text-red-500">*</span>
                </Label>
                <Select value={year} onValueChange={setYear}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    {YEARS.map((y) => (
                      <SelectItem key={y} value={y}>
                        {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Division */}
              <div className="space-y-2">
                <Label htmlFor="division">
                  Division <span className="text-red-500">*</span>
                </Label>
                <Select value={division} onValueChange={setDivision}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select division" />
                  </SelectTrigger>
                  <SelectContent>
                    {DIVISIONS.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Semester (optional) */}
              <div className="space-y-2">
                <Label htmlFor="semester">Semester (Optional)</Label>
                <Select value={semester} onValueChange={setSemester}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select semester" />
                  </SelectTrigger>
                  <SelectContent>
                    {SEMESTERS.map((s) => (
                      <SelectItem key={s} value={s}>
                        Semester {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {/* Error Message */}
          {error && (
            <div className="flex gap-2 p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-700">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Save Setup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
