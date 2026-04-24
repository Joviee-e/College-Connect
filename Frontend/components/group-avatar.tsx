"use client"

import { useState } from "react"

import { API_BASE_URL } from "@/lib/api"
const BACKEND = API_BASE_URL

/** Resolves a raw icon value to a full image src, or null if it's not an image URL. */
function resolveImageSrc(icon?: string | null): string | null {
    if (!icon) return null
    if (icon.startsWith("http")) return icon
    if (icon.startsWith("uploads/")) return `${BACKEND}/${icon}`
    if (icon.startsWith("/uploads/") || icon.startsWith("/static/")) {
        return `${BACKEND}${icon}`
    }
    // Handle plain uploaded filenames, e.g. "group_<id>_<uuid>.jpeg"
    if (/\.(png|jpe?g|gif|webp|svg)$/i.test(icon)) {
        return `${BACKEND}/uploads/${icon}`
    }
    // Anything else (emoji, plain text) is not an image
    return null
}


interface GroupAvatarProps {
    icon?: string | null
    name: string
    size?: "xs" | "sm" | "md" | "lg" | "xl"
    className?: string
    /** If true, renders as a rounded square instead of circle */
    rounded?: boolean
}

const sizeMap = {
    xs: { outer: "w-6 h-6", text: "text-xs" },
    sm: { outer: "w-9 h-9", text: "text-sm" },
    md: { outer: "w-11 h-11", text: "text-sm" },
    lg: { outer: "w-16 h-16", text: "text-lg" },
    xl: { outer: "w-20 h-20", text: "text-xl" },
}

const gradients = [
    "from-teal-500 to-cyan-500",
    "from-blue-500 to-indigo-500",
    "from-violet-500 to-purple-500",
    "from-rose-500 to-pink-500",
]

function getGradient(name: string) {
    return gradients[name.charCodeAt(0) % gradients.length]
}

function getInitials(name: string) {
    const parts = name.trim().split(" ")
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    return name.slice(0, 2).toUpperCase()
}

export default function GroupAvatar({
    icon,
    name,
    size = "md",
    className = "",
    rounded = false,
}: GroupAvatarProps) {
    const [imgError, setImgError] = useState(false)
    const { outer, text } = sizeMap[size]
    const borderRadius = rounded ? "rounded-xl" : "rounded-full"
    const imgSrc = resolveImageSrc(icon)
    const showImage = !!imgSrc && !imgError

    return (
        <div
            className={`${outer} ${borderRadius} flex items-center justify-center flex-shrink-0 overflow-hidden ${showImage ? "bg-secondary" : `bg-gradient-to-br ${getGradient(name)}`
                } ${className}`}
        >
            {showImage ? (
                <img
                    src={imgSrc}
                    alt=""
                    aria-label={name}
                    className="w-full h-full object-cover"
                    onError={() => setImgError(true)}
                />
            ) : (
                <span className={`${text} font-semibold text-white`}>{getInitials(name)}</span>
            )}
        </div>
    )
}
