"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

interface UserAvatarProps {
  name: string
  avatar?: string
  size?: "sm" | "md" | "lg" | "xl"
  className?: string
  showStatus?: boolean
  status?: "online" | "offline" | "away"
}

export default function UserAvatar({
  name,
  avatar,
  size = "md",
  className = "",
  showStatus = false,
  status = "offline",
}: UserAvatarProps) {
  const sizeClasses = {
    sm: "w-8 h-8 text-xs",
    md: "w-10 h-10 text-sm",
    lg: "w-16 h-16 text-lg",
    xl: "w-24 h-24 text-xl",
  }

  const getInitials = (name: string) => {
    const parts = name.split(" ")
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    }
    return name.slice(0, 2).toUpperCase()
  }

  const getGradient = (name: string) => {
    const gradients = [
      "from-teal-500 to-cyan-500",
      "from-blue-500 to-teal-500",
      "from-cyan-500 to-blue-500",
      "from-teal-600 to-blue-600",
    ]
    const index = name.charCodeAt(0) % gradients.length
    return gradients[index]
  }

  const statusColors = {
    online: "bg-green-500",
    away: "bg-yellow-500",
    offline: "bg-gray-400",
  }

  return (
    <div className={`relative ${className}`}>
      <Avatar className={sizeClasses[size]}>
        <AvatarImage src={avatar || "/placeholder.svg"} alt={name} />
        <AvatarFallback className={`bg-gradient-to-br ${getGradient(name)} text-white font-semibold`}>
          {getInitials(name)}
        </AvatarFallback>
      </Avatar>
      {showStatus && (
        <span
          className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-background ${statusColors[status]}`}
        />
      )}
    </div>
  )
}

