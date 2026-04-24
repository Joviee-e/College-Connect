"use client"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useState } from "react"
import { Camera } from "lucide-react"

export default function ProfilePage() {
    const [isEditing, setIsEditing] = useState(false)

    return (
        <div className="p-6 max-w-4xl mx-auto space-y-8">
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold text-foreground">My Profile</h1>
                <Button variant={isEditing ? "ghost" : "outline"} onClick={() => setIsEditing(!isEditing)}>
                    {isEditing ? "Cancel" : "Edit Profile"}
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Profile Card */}
                <Card className="p-6 col-span-1 flex flex-col items-center text-center space-y-4 h-fit">
                    <div className="relative group cursor-pointer">
                        <Avatar className="w-32 h-32">
                            <AvatarImage src="/placeholder-user.jpg" />
                            <AvatarFallback className="text-4xl">AS</AvatarFallback>
                        </Avatar>
                        {isEditing && (
                            <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <Camera className="text-white w-8 h-8" />
                            </div>
                        )}
                    </div>
                    <div>
                        <h2 className="text-xl font-bold">Alice Smith</h2>
                        <p className="text-muted-foreground">Computer Science • Year 2</p>
                    </div>
                    <div className="flex flex-wrap gap-2 justify-center">
                        <Badge variant="secondary">Student</Badge>
                        <Badge variant="outline">Verified</Badge>
                    </div>
                </Card>

                {/* Details Form */}
                <Card className="p-8 col-span-1 md:col-span-2 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Full Name</label>
                            <Input defaultValue="Alice Smith" disabled={!isEditing} />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Username</label>
                            <Input defaultValue="@alice" disabled />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Department</label>
                            <Input defaultValue="Computer Science" disabled={!isEditing} />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Year</label>
                            <Input defaultValue="2nd Year" disabled={!isEditing} />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium">Bio</label>
                        <Textarea
                            defaultValue="Passionate about AI and Web Development. Always looking to learn new things!"
                            disabled={!isEditing}
                            className="resize-none h-24"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium block mb-2">Interests</label>
                        <div className="flex flex-wrap gap-2">
                            {["React", "Machine Learning", "Hackathons", "Design"].map((tag) => (
                                <Badge key={tag} variant="secondary" className="px-3 py-1 text-sm">
                                    {tag} {isEditing && <span className="ml-2 cursor-pointer opacity-50 hover:opacity-100">×</span>}
                                </Badge>
                            ))}
                            {isEditing && (
                                <Badge variant="outline" className="px-3 py-1 text-sm border-dashed cursor-pointer hover:bg-muted">
                                    + Add Interest
                                </Badge>
                            )}
                        </div>
                    </div>

                    {isEditing && (
                        <div className="flex justify-end pt-4">
                            <Button>Save Changes</Button>
                        </div>
                    )}
                </Card>
            </div>
        </div>
    )
}
