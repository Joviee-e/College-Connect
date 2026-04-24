"use client"
// app/dms/layout.tsx


import { ReactNode } from "react"
export default function DMsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="h-full flex bg-background">
      {children}
    </div>
  )
}
