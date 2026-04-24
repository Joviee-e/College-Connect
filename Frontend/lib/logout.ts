"use client"
import { signOut } from "firebase/auth"
import { auth } from "@/lib/firebase"

export async function logout(router: any) {
  try {
    // Firebase logout
    if (auth.currentUser) {
      await signOut(auth)
    }
  } catch (error) {
    console.error("Firebase sign out error:", error)
    // Continue with cleanup even if signOut fails
  }

  // Clear auth cookie
  document.cookie = "authToken=; path=/; max-age=0; SameSite=Lax"

  // Clear localStorage
  localStorage.removeItem("user")
  localStorage.removeItem("adminMode")
  localStorage.removeItem("pendingUser")

  // Redirect to login
  router.replace("/login")
}
