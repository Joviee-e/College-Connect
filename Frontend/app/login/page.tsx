"use client"
import { API_BASE_URL } from "@/lib/api"
// app/login/page.tsx


import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { GraduationCap, Eye, EyeOff } from "lucide-react"
import Link from "next/link"
import Image from "next/image"


import {
  signInWithEmailAndPassword,
  signInWithCustomToken,
} from "firebase/auth"

import { auth } from "@/services/firebase" // unified import


export default function LoginPage() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [otp, setOtp] = useState("")

  const [showPassword, setShowPassword] = useState(false)
  const [loginMode, setLoginMode] = useState<"user" | "admin">("user")
  const [authMethod, setAuthMethod] = useState<"password" | "otp">("password")

  const [isLoading, setIsLoading] = useState(false)
  const [otpSent, setOtpSent] = useState(false)
  const reason = searchParams.get("reason")

  const getPasswordLoginErrorMessage = (code?: string) => {
    switch (code) {
      case "auth/user-not-found":
        return "No account found for this email."
      case "auth/wrong-password":
      case "auth/invalid-credential":
        return "Incorrect email or password."
      case "auth/invalid-email":
        return "Please enter a valid email address."
      case "auth/too-many-requests":
        return "Too many failed attempts. Please try again later."
      default:
        return "Password login failed. Please try again."
    }
  }

  // ---------------------------
  // 🔁 ROLE-BASED REDIRECT
  // ---------------------------
  const handleUserType = (data: any) => {
    if (loginMode === "admin") {
      if (data.role === "teacher" || data.role === "admin") {
        if (!data.profileComplete) {
          router.replace("/teacher/setup")
        } else {
          router.replace("/admin")
        }
      } else {
        alert("Admin mode is only for teachers/admins")
        setIsLoading(false)
      }
      return
    }

    // Regular user
    if (data.role === "teacher" && !data.profileComplete) {
      router.replace("/teacher/setup")
    } else if (data.role === "student" && !data.profileComplete) {
      router.replace("/student/setup")
    } else {
      router.replace("/notes")
    }
  }

  // ---------------------------
  // 🔐 FETCH USER PROFILE
  // ---------------------------
  const fetchUserProfile = async (token: string) => {
    const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })

    if (!res.ok) throw new Error("Failed to fetch user profile")

    const data = await res.json()

    localStorage.setItem("authToken", token)
    document.cookie = `authToken=${token}; path=/; SameSite=Lax`
    document.cookie = `userRole=${data.role || ""}; path=/; SameSite=Lax`
    document.cookie = `profileComplete=${data.profileComplete ? "true" : "false"}; path=/; SameSite=Lax`
    localStorage.setItem("user", JSON.stringify(data))
    if (data?.username) {
      localStorage.setItem("username", data.username)
    }

    handleUserType(data)
  }

  // ---------------------------
  // 🔐 PASSWORD LOGIN
  // ---------------------------
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault()

    const normalizedEmail = email.trim().toLowerCase()
    const normalizedPassword = password.trim()

    if (!normalizedEmail || !normalizedPassword) return alert("Enter email and password")

    setIsLoading(true)

    try {
      // Try Firebase email/password
      const cred = await signInWithEmailAndPassword(auth, normalizedEmail, normalizedPassword)
      const token = await cred.user.getIdToken()

      await fetchUserProfile(token)
    } catch (err: any) {
      console.warn("Password login failed:", err.code)

      // Fallback: username login via custom token
      if (!normalizedEmail.includes("@")) {
        await handleCustomTokenLogin(normalizedEmail)
      } else {
        alert(getPasswordLoginErrorMessage(err?.code))
      }
    }

    setIsLoading(false)
  }

  // ---------------------------
  // 🔐 USERNAME / CUSTOM TOKEN
  // ---------------------------
  const handleCustomTokenLogin = async (username: string) => {
    const res = await fetch(`${API_BASE_URL}/api/auth/custom-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username }),
    })

    if (!res.ok) throw new Error("Custom token auth failed")

    const { token } = await res.json()

    const cred = await signInWithCustomToken(auth, token)
    const idToken = await cred.user.getIdToken()

    await fetchUserProfile(idToken)
  }

  // ---------------------------
  // 📧 SEND OTP
  // ---------------------------
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault()

    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail) return alert("Enter email")

    setIsLoading(true)

    const res = await fetch(`${API_BASE_URL}/api/auth/send-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: normalizedEmail }),
    })

    setIsLoading(false)

    if (!res.ok) return alert("Failed to send OTP")

    setOtpSent(true)
    alert("OTP sent")
  }

  // ---------------------------
  // 🔢 VERIFY OTP LOGIN
  // ---------------------------
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()

    const normalizedEmail = email.trim().toLowerCase()
    if (!otp) return alert("Enter OTP")
    if (!normalizedEmail) return alert("Enter email")

    setIsLoading(true)

    const res = await fetch(`${API_BASE_URL}/api/auth/login-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: normalizedEmail, otp }),
    })

    if (!res.ok) {
      setIsLoading(false)
      return alert("Invalid OTP")
    }

    const { token } = await res.json()

    const cred = await signInWithCustomToken(auth, token)
    const idToken = await cred.user.getIdToken()

    await fetchUserProfile(idToken)

    setIsLoading(false)
  }

  // ======================================================
  // 🎨 UI
  // ======================================================

    return (
    <div className="auth-page relative min-h-screen flex items-center justify-center p-4 overflow-hidden">

      {/* Background Image */}
      <Image
        src="/login-bg.jpg"
        alt="Login Background"
        fill
        priority
        className="object-cover blur-sm scale-105"
      />

      {/* Dark Overlay */}
      <div className="absolute inset-0 bg-black/30" />

      {/* Login Card */}
      <Card className="relative w-full max-w-md p-8 bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl rounded-2xl">

        {/* HEADER */}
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

          <h1 className="text-3xl font-bold text-white">Welcome Back</h1>
          <p className="text-white/70">Sign in to continue</p>
        </div>
        {reason === "password-updated" && (
          <p className="mb-4 rounded-md border border-emerald-300/40 bg-emerald-500/20 px-3 py-2 text-sm text-emerald-100">
            Password updated successfully. Please sign in with your new password.
          </p>
        )}

        {/* MODE SWITCH */}
        <div className="flex gap-2 mb-6">
          <Button
            type="button"
            variant={loginMode === "user" ? "default" : "outline"}
            onClick={() => setLoginMode("user")}
            className="flex-1"
          >
            User
          </Button>

          <Button
            type="button"
            variant={loginMode === "admin" ? "default" : "outline"}
            onClick={() => setLoginMode("admin")}
            className="flex-1"
          >
            Admin
          </Button>
        </div>

        {/* PASSWORD LOGIN */}
        {authMethod === "password" && (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <Input
              type="email"
              placeholder="College Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <Button className="w-full" disabled={isLoading}>
              {isLoading ? "Signing in..." : "Sign In"}
            </Button>
          </form>
        )}

        {/* OTP LOGIN */}
        {authMethod === "otp" && (
          <form
            onSubmit={otpSent ? handleVerifyOtp : handleSendOtp}
            className="space-y-4"
          >
            <Input
              type="email"
              placeholder="College Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={otpSent}
              required
            />

            {otpSent && (
              <Input
                type="text"
                placeholder="Enter OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value.slice(0, 6))}
                maxLength={6}
                required
              />
            )}

            <Button className="w-full" disabled={isLoading}>
              {isLoading
                ? "Processing..."
                : otpSent
                ? "Verify OTP"
                : "Send OTP"}
            </Button>
          </form>
        )}

        {/* FOOTER */}
        <p className="text-center text-sm mt-6 text-white/80">
          No account?{" "}
          <Link href="/register" className="text-white underline">
            Create one
          </Link>
        </p>

        <p className="text-center text-sm mt-2">
          <button
            type="button"
            onClick={() =>
              setAuthMethod(authMethod === "password" ? "otp" : "password")
            }
            className="text-white underline"
          >
            {authMethod === "password"
              ? "Login with OTP"
              : "Back to password login"}
          </button>
        </p>

      </Card>
    </div>
  )
}
