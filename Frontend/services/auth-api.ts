import { auth } from "./firebase";

import { API_BASE_URL } from "@/lib/api"
const API_URL = API_BASE_URL;

export interface PublicUserProfile {
    uid: string;
    name: string;
    email?: string;
    role: "student" | "teacher" | "admin";
    isClassTeacher?: boolean;
    department?: string;
    year?: string;
    division?: string;
    semester?: string;
    subjects?: string[];
    bio?: string;
    avatar?: string;
    createdAt?: any;
}

export const getPublicUserProfile = async (userId: string): Promise<PublicUserProfile | null> => {
    try {
        const response = await fetch(`${API_URL}/api/auth/user/${userId}`);

        if (!response.ok) {
            if (response.status === 404) return null;
            throw new Error(`Failed to fetch user profile: ${response.statusText}`);
        }

        return await response.json();
    } catch (error) {
        console.error("Error fetching public profile:", error);
        return null;
    }
};
