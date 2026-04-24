"use client"
// app/group/page.tsx


import { useEffect } from "react"
import { useRouter } from "next/navigation"
import GroupList from "@/components/group-list"

export default function GroupsHomePage() {
  const router = useRouter()

  useEffect(() => {
    const user = localStorage.getItem("user")
    if (!user) {
      router.replace("/login")
    }
  }, [router])

  return (
    <div className="h-screen flex overflow-hidden bg-background">
      <GroupList />
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        Select a group to start chatting
      </div>
    </div>
  )
}
