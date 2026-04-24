"use client"

import { useState } from "react"
import { Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"

interface AvatarSelectorProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    onSelect: (avatarUrl: string) => void
    currentAvatar?: string
}

// Cool preset avatars - using DiceBear API for consistent, fun avatars
const PRESET_AVATARS = [
    "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix",
    "https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka",
    "https://api.dicebear.com/7.x/avataaars/svg?seed=Jasmine",
    "https://api.dicebear.com/7.x/avataaars/svg?seed=Max",
    "https://api.dicebear.com/7.x/avataaars/svg?seed=Luna",
    "https://api.dicebear.com/7.x/avataaars/svg?seed=Oliver",
    "https://api.dicebear.com/7.x/avataaars/svg?seed=Sophie",
    "https://api.dicebear.com/7.x/avataaars/svg?seed=Charlie",
    "https://api.dicebear.com/7.x/bottts/svg?seed=Robot1",
    "https://api.dicebear.com/7.x/bottts/svg?seed=Robot2",
    "https://api.dicebear.com/7.x/bottts/svg?seed=Robot3",
    "https://api.dicebear.com/7.x/bottts/svg?seed=Robot4",
    "https://api.dicebear.com/7.x/adventurer/svg?seed=Alex",
    "https://api.dicebear.com/7.x/adventurer/svg?seed=Sam",
    "https://api.dicebear.com/7.x/adventurer/svg?seed=Jordan",
    "https://api.dicebear.com/7.x/adventurer/svg?seed=Taylor",
    "https://api.dicebear.com/7.x/lorelei/svg?seed=Emma",
    "https://api.dicebear.com/7.x/lorelei/svg?seed=Lily",
    "https://api.dicebear.com/7.x/lorelei/svg?seed=Grace",
    "https://api.dicebear.com/7.x/lorelei/svg?seed=Mia",
]

export default function AvatarSelector({
    open,
    onOpenChange,
    onSelect,
    currentAvatar,
}: AvatarSelectorProps) {
    const [selectedAvatar, setSelectedAvatar] = useState(currentAvatar || "")

    const handleSelect = (avatarUrl: string) => {
        setSelectedAvatar(avatarUrl)
    }

    const handleConfirm = () => {
        onSelect(selectedAvatar)
        onOpenChange(false)
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Choose Your Avatar</DialogTitle>
                </DialogHeader>

                <div className="grid grid-cols-4 sm:grid-cols-5 gap-4 py-4">
                    {PRESET_AVATARS.map((avatarUrl, index) => (
                        <button
                            key={index}
                            onClick={() => handleSelect(avatarUrl)}
                            className={`relative aspect-square rounded-full overflow-hidden border-2 transition-all hover:scale-105 ${selectedAvatar === avatarUrl
                                    ? "border-primary ring-2 ring-primary ring-offset-2"
                                    : "border-border hover:border-primary/50"
                                }`}
                        >
                            <img
                                src={avatarUrl}
                                alt={`Avatar ${index + 1}`}
                                className="w-full h-full object-cover"
                            />
                            {selectedAvatar === avatarUrl && (
                                <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                                    <Check className="w-6 h-6 text-primary" />
                                </div>
                            )}
                        </button>
                    ))}
                </div>

                <div className="flex gap-3 justify-end pt-4 border-t">
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button onClick={handleConfirm} disabled={!selectedAvatar}>
                        Select Avatar
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
