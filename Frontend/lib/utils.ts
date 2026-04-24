import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Return a safe display name for uploaders (handles undefined/empty/whitespace)
export function getDisplayName(name?: string | null) {
  return name && name.trim() ? name : "Unknown"
}


