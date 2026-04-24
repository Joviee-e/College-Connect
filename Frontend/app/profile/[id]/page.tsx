"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Loader2, ArrowLeft, MessageCircle } from "lucide-react"
import { getPublicUserProfile, PublicUserProfile } from "@/services/auth-api"
import { auth } from "@/services/firebase"
import { onAuthStateChanged, User } from "firebase/auth"

export default function UserProfilePage() {
    const params = useParams()
    const router = useRouter()
    const [user, setUser] = useState<User | null>(null)
    const [profile, setProfile] = useState<PublicUserProfile | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const userId = params.id as string

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser)
        })
        return () => unsubscribe()
    }, [])

    useEffect(() => {
        if (!userId) return

        const fetchProfile = async () => {
            setLoading(true)
            try {
                const data = await getPublicUserProfile(userId)
                if (data) {
                    setProfile(data)
                } else {
                    setError("User not found")
                }
            } catch (err) {
                setError("Failed to load profile")
            } finally {
                setLoading(false)
            }
        }

        fetchProfile()
    }, [userId])

    if (loading) {
        return (
            <div className="flex justify-center items-center min-h-[50vh]">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        )
    }

    if (error || !profile) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4">
                <h2 className="text-2xl font-bold text-red-500">{error || "User not found"}</h2>
                <Button onClick={() => router.back()}>Go Back</Button>
            </div>
        )
    }

    const isOwnProfile = user?.uid === profile.uid

    return (
        <div className="p-6 max-w-4xl mx-auto space-y-8">
            <div className="flex items-center justify-between">
                <Button variant="ghost" onClick={() => router.back()} className="gap-2">
                    <ArrowLeft className="w-4 h-4" /> Back
                </Button>
                {/* Only show 'Edit' if it's the current user's profile */}
                {isOwnProfile && (
                    <Button variant="outline" onClick={() => router.push("/profile")}>
                        Edit My Profile
                    </Button>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Profile Card */}
                <Card className="p-6 col-span-1 flex flex-col items-center text-center space-y-4 h-fit">
                    <div className="relative">
                        <Avatar className="w-32 h-32">
                            <AvatarImage src={profile.avatar || "/placeholder-user.jpg"} />
                            <AvatarFallback className="text-4xl">{profile.name.charAt(0).toUpperCase()}</AvatarFallback>
                        </Avatar>
                    </div>
                    <div>
                        <h2 className="text-xl font-bold">{profile.name}</h2>
                        <p className="text-muted-foreground">{profile.department || "No Department"} • {profile.role}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 justify-center">
                        <Badge variant="secondary" className="capitalize">{profile.role}</Badge>
                        {/* Add verified badge logic if needed */}
                    </div>

                    {!isOwnProfile && (
                        <Button className="w-full gap-2" onClick={() => router.push(`/dms?userId=${profile.uid}`)}>
                            <MessageCircle className="w-4 h-4" /> Message
                        </Button>
                    )}
                </Card>

                {/* Details — display only */}
                <Card className="p-8 col-span-1 md:col-span-2 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <p className="text-sm font-medium text-muted-foreground">Full Name</p>
                            <p className="text-sm bg-muted rounded-md px-3 py-2">{profile.name}</p>
                        </div>
                        <div className="space-y-1">
                            <p className="text-sm font-medium text-muted-foreground">Email</p>
                            <p className="text-sm bg-muted rounded-md px-3 py-2">{profile.email || "Hidden"}</p>
                        </div>
                        <div className="space-y-1">
                            <p className="text-sm font-medium text-muted-foreground">Department</p>
                            <p className="text-sm bg-muted rounded-md px-3 py-2">{profile.department || "Not specified"}</p>
                        </div>
                        <div className="space-y-1">
                            <p className="text-sm font-medium text-muted-foreground">Year</p>
                            <p className="text-sm bg-muted rounded-md px-3 py-2">{profile.year || "Not specified"}</p>
                        </div>
                    </div>

                    <div className="space-y-1">
                        <p className="text-sm font-medium text-muted-foreground">Bio</p>
                        <p className="text-sm bg-muted rounded-md px-3 py-2 min-h-[6rem] whitespace-pre-wrap">{profile.bio || "No bio available."}</p>
                    </div>
                </Card>
            </div>
        </div>
    )
}
