const browserOrigin = typeof window !== "undefined" ? window.location.origin : ""

export const API_BASE_URL =
  (process.env.NEXT_PUBLIC_API_URL || "").trim() ||
  (process.env.NEXT_PUBLIC_BACKEND_URL || "").trim() ||
  browserOrigin ||
  "http://127.0.0.1:5000"
