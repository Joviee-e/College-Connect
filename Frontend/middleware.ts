import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

const PUBLIC_PATHS = new Set(["/", "/login", "/register", "/verify-otp"])

const isPublicPath = (pathname: string) => {
  if (PUBLIC_PATHS.has(pathname)) return true
  if (pathname.startsWith("/api")) return true
  if (pathname.startsWith("/_next")) return true
  if (pathname.includes(".")) return true
  return false
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (isPublicPath(pathname)) {
    return NextResponse.next()
  }

  const token = request.cookies.get("authToken")?.value
  const role = request.cookies.get("userRole")?.value
  const profileComplete = request.cookies.get("profileComplete")?.value === "true"

  const acceptHeader = request.headers.get("accept") || ""
  const isHtml = acceptHeader.includes("text/html")

  if (!token) {
    if (request.method === "GET" && isHtml) {
      return NextResponse.redirect(new URL("/login", request.url))
    }
    return NextResponse.next()
  }

  if (role === "student" && !profileComplete && pathname !== "/student/setup") {
    return NextResponse.redirect(new URL("/student/setup", request.url))
  }
  if ((role === "teacher" || role === "admin") && !profileComplete && pathname !== "/teacher/setup") {
    return NextResponse.redirect(new URL("/teacher/setup", request.url))
  }

  // Protect superadmin route
  if (pathname.startsWith("/superadmin") && role !== "superadmin") {
    if (request.method === "GET" && isHtml) {
      return NextResponse.redirect(new URL("/", request.url))
    }
    return NextResponse.next()
  }

  if (pathname === "/student/setup" && role && role !== "student") {
    return NextResponse.redirect(new URL("/notes", request.url))
  }

  if (pathname === "/teacher/setup" && role === "student") {
    return NextResponse.redirect(new URL("/notes", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
