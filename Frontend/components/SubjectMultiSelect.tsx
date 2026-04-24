"use client"

import { useState } from "react"
import { X, Plus } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface SubjectMultiSelectProps {
  value: string[]
  onChange: (subjects: string[]) => void
  suggestions?: string[]
}

const DEFAULT_SUBJECTS = [
  "DBMS",
  "Operating Systems",
  "Computer Networks",
  "Data Structures",
  "Algorithms",
  "Advanced Java",
  "Web Technology",
  "Software Engineering",
  "Machine Learning",
  "Artificial Intelligence",
]

export default function SubjectMultiSelect({
  value,
  onChange,
  suggestions = DEFAULT_SUBJECTS,
}: SubjectMultiSelectProps) {
  const [input, setInput] = useState("")

  const addSubject = (subject: string) => {
    if (!subject) return
    if (value.includes(subject)) return
    onChange([...value, subject])
    setInput("")
  }

  const removeSubject = (subject: string) => {
    onChange(value.filter((s) => s !== subject))
  }

  return (
    <div className="space-y-3">
      {/* Selected subjects */}
      <div className="flex flex-wrap gap-2">
        {value.map((subject) => (
          <span
            key={subject}
            className="flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-1 text-sm"
          >
            {subject}
            <button
              type="button"
              onClick={() => removeSubject(subject)}
              className="hover:text-red-500"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}

        {value.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No subjects selected
          </p>
        )}
      </div>

      {/* Input */}
      <div className="flex gap-2">
        <Input
          placeholder="Add subject (e.g. Compiler Design)"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              addSubject(input.trim())
            }
          }}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={() => addSubject(input.trim())}
        >
          <Plus className="w-4 h-4" />
        </Button>
      </div>

      {/* Suggestions */}
      <div className="flex flex-wrap gap-2">
        {suggestions.map((subject) => {
          const active = value.includes(subject)
          return (
            <button
              key={subject}
              type="button"
              onClick={() => addSubject(subject)}
              disabled={active}
              className={cn(
                "rounded-md border px-3 py-1 text-xs transition",
                active
                  ? "bg-primary text-primary-foreground border-primary cursor-not-allowed"
                  : "hover:bg-secondary"
              )}
            >
              {subject}
            </button>
          )
        })}
      </div>
    </div>
  )
}
