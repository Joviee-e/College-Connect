"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Loader2 } from "lucide-react"
import { signInWithEmailAndPassword } from "firebase/auth"
import { auth } from "@/lib/firebase"
import Image from "next/image"

import { API_BASE_URL } from "@/lib/api"

export default function VerifyOtpPage() {
  const router = useRouter()
  const [otp, setOtp] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const handleVerify = async () => {
    if (otp.length !== 6) {
      alert("Invalid OTP")
      return
    }

    setIsLoading(true)

    try {
      const pendingUser = localStorage.getItem("pendingUser")

      if (!pendingUser) {
        alert("Registration data missing")
        setIsLoading(false)
        return
      }

      const user = JSON.parse(pendingUser)

      const res = await fetch(`${API_BASE_URL}/api/auth/verify-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: user.email,
          otp: otp,
          name: user.name,
          password: user.password,
          department: user.department,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        alert(data.message || "OTP verification failed")
        setIsLoading(false)
        return
      }

      try {
        const cred = await signInWithEmailAndPassword(
          auth,
          user.email,
          user.password
        )

        const token = await cred.user.getIdToken()

        localStorage.setItem("authToken", token)
        document.cookie = `authToken=${token}; path=/; SameSite=Lax`

      } catch (signInErr) {
        console.error("Auto sign-in failed:", signInErr)
        alert("Account created but auto sign-in failed. Please login manually.")

        localStorage.removeItem("pendingUser")
        router.replace("/login")
        return
      }

      const token = localStorage.getItem("authToken")
      const meRes = await fetch(`${API_BASE_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const profile = meRes.ok ? await meRes.json() : { ...data, email: user.email }

      localStorage.setItem("user", JSON.stringify(profile))
      document.cookie = `userRole=${profile.role || data.role || ""}; path=/; SameSite=Lax`
      document.cookie = `profileComplete=${profile.profileComplete ? "true" : "false"}; path=/; SameSite=Lax`

      localStorage.removeItem("pendingUser")

      if (profile.role === "teacher" || profile.role === "admin") {
        localStorage.setItem("adminMode", "true")

        if (profile.profileComplete) {
          router.replace("/admin")
        } else {
          router.replace("/teacher/setup")
        }
      } else if (profile.role === "student" && !profile.profileComplete) {
        router.replace("/student/setup")
      } else {
        router.replace("/notes")
      }

    } catch (err) {
      alert("Server error. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="auth-page relative min-h-screen flex items-center justify-center p-4 overflow-hidden">
      <Image
        src="/login-bg.jpg"
        alt="Verify OTP Background"
        fill
        priority
        className="object-cover blur-sm scale-105"
      />

      <div className="absolute inset-0 bg-black/30" />

      <Card className="relative w-full max-w-md p-8 bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl rounded-2xl">
        <div className="text-center mb-8">
          <div className="w-20 h-20 flex items-center justify-center mx-auto mb-4">
            <Image
              src="/college-logo.png"
              alt="College Logo"
              width={80}
              height={80}
              className="object-contain"
            />
          </div>

          <h1 className="text-3xl font-bold text-white">Verify Email</h1>
          <p className="text-white/70">Enter the 6-digit OTP sent to your email</p>
        </div>

        <Input
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="Enter OTP"
          maxLength={6}
          className="text-center tracking-widest text-lg mb-4"
        />

        <Button onClick={handleVerify} className="w-full" disabled={isLoading}>
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Verifying...
            </span>
          ) : (
            "Verify"
          )}
        </Button>
      </Card>
    </div>
  )
}
