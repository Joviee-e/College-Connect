"use client"

import { useEffect, useState } from "react"
import { onAuthStateChanged, User } from "firebase/auth"
import { auth } from "@/services/firebase"

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
  const unsub = onAuthStateChanged(auth, (firebaseUser: User | null) => {
    setUser(firebaseUser)
    setLoading(false)
  })

  return () => unsub()
}, [])


  return { user, loading }
}
