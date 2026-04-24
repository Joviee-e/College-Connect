"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Loader2 } from "lucide-react"
import Image from "next/image"
import Link from "next/link"

import { API_BASE_URL } from "@/lib/api"

export default function RegisterPage() {
  const router = useRouter()

  const [form, setForm] = useState({
    name: "",
    email: "",
    username: "",
    password: "",
    confirmPassword: "",
    role: "",
  })

  useEffect(() => {
    document.cookie = "authToken=; path=/; max-age=0"
  }, [])

  const [isLoading, setIsLoading] = useState(false)

  const studentEmailRegex = /^[a-zA-Z0-9]+@[a-z]+\.fcrit\.ac\.in$/
  const teacherEmailRegex = /^[a-zA-Z.0-9]+@fcrit\.ac\.in$/

  const detectRole = (email: string) => {
    if (studentEmailRegex.test(email)) return "student"
    if (teacherEmailRegex.test(email)) return "teacher"
    return ""
  }

  const getPasswordChecks = () => {
    const p = form.password
    return {
      length: p.length >= 8,
      uppercase: /[A-Z]/.test(p),
      lowercase: /[a-z]/.test(p),
      number: /\d/.test(p),
      special: /[^A-Za-z0-9]/.test(p),
    }
  }

  const passwordStrength = () => {
    const passed = Object.values(getPasswordChecks()).filter(Boolean).length
    if (passed <= 2) return "Weak"
    if (passed <= 4) return "Medium"
    return "Strong"
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target

    if (name === "email") {
      const role = detectRole(value)
      setForm({ ...form, email: value, role })
    } else {
      setForm({ ...form, [name]: value })
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!form.role) {
      alert("Please use a valid FCRIT email")
      return
    }

    if (form.password !== form.confirmPassword) {
      alert("Passwords do not match")
      return
    }

    setIsLoading(true)

    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/send-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: form.email,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        alert(data.message || "Failed to send OTP")
        setIsLoading(false)
        return
      }
      localStorage.setItem(
        "pendingUser",
        JSON.stringify({
          name: form.name,
          email: form.email,
          username: form.username,
          password: form.password,
          department: "IT",
          role: data.role || form.role,
        })
      )

      router.push("/verify-otp")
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
        alt="Register Background"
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

          <h1 className="text-3xl font-bold text-white">Create Account</h1>
          <p className="text-white/70">Use your FCRIT college email to register</p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <Input
            name="name"
            placeholder="Full Name"
            onChange={handleChange}
            required
          />

          <Input
            name="email"
            type="email"
            placeholder="College Email"
            onChange={handleChange}
            required
          />

          {form.email && !form.role && (
            <p className="text-xs text-red-300">Invalid FCRIT email format</p>
          )}

          {form.role && (
            <p className="text-xs text-emerald-200">
              Detected role: <b>{form.role}</b>
            </p>
          )}

          <Input
            name="username"
            placeholder="Username"
            onChange={handleChange}
            required
          />

          <Input
            name="password"
            type="password"
            placeholder="Password"
            onChange={handleChange}
            required
          />

          <div className="text-xs space-y-1">
            {Object.entries(getPasswordChecks()).map(([key, value]) => (
              <p key={key} className={value ? "text-emerald-200" : "text-white/70"}>
                -{" "}
                {key === "length"
                  ? "At least 8 characters"
                  : key === "uppercase"
                  ? "One uppercase letter"
                  : key === "lowercase"
                  ? "One lowercase letter"
                  : key === "number"
                  ? "One number"
                  : "One special character"}
              </p>
            ))}
          </div>

          <Input
            name="confirmPassword"
            type="password"
            placeholder="Confirm Password"
            onChange={handleChange}
            required
          />

          <p className="text-xs text-white/70">
            Password strength:{" "}
            <span
              className={
                passwordStrength() === "Strong"
                  ? "text-emerald-200"
                  : passwordStrength() === "Medium"
                  ? "text-yellow-200"
                  : "text-red-300"
              }
            >
              {passwordStrength()}
            </span>
          </p>

          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Sending OTP...
              </span>
            ) : (
              "Register"
            )}
          </Button>
        </form>

        <p className="text-center text-sm mt-6 text-white/80">
          Already have an account?{" "}
          <Link href="/login" className="text-white underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  )
}
