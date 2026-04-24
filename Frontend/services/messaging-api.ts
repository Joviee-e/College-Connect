"use client"
import { auth } from "./firebase";
import type { ChatMessage } from "./firebase-messaging";

import { API_BASE_URL } from "@/lib/api"
const API_URL = API_BASE_URL;

const getAuthHeaders = async (): Promise<HeadersInit> => {
  const user = auth.currentUser;
  let token: string | null = null;

  if (user) {
    token = await user.getIdToken(true);
  } else if (typeof window !== "undefined") {
    token = localStorage.getItem("authToken");
  }

  if (!token) return {};

  return {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json",
  } as HeadersInit;
};

export const getChatHistory = async (
  conversationId: string,
  limit = 50
): Promise<{ messages: ChatMessage[]; hasMore: boolean }> => {
  const headers = await getAuthHeaders();
  const res = await fetch(
    `${API_URL}/api/messaging/conversations/${conversationId}/messages?limit=${limit}`,
    { headers }
  );

  if (!res.ok) {
    throw new Error("Failed to load chat history");
  }

  return res.json();
};

export const markConversationSeen = async (
  conversationId: string
): Promise<void> => {
  const headers = await getAuthHeaders();
  await fetch(
    `${API_URL}/api/messaging/conversations/${conversationId}/mark-seen`,
    { method: "POST", headers }
  );
};

export const markMessageDelivered = async (
  messageId: string,
  conversationId: string
): Promise<void> => {
  const headers = await getAuthHeaders();
  await fetch(
    `${API_URL}/api/messaging/messages/${messageId}/delivered`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify({ conversationId }),
    }
  );
};

export const deleteMessage = async (messageId: string): Promise<void> => {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/api/messaging/messages/${messageId}`, {
    method: "DELETE",
    headers,
  });

  if (!res.ok) {
    throw new Error("Failed to delete message");
  }
};

export const uploadFileToStorage = async (file: File): Promise<string> => {
  const user = auth.currentUser;
  if (!user) throw new Error("Authentication required");
  const token = await user.getIdToken(true);

  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_URL}/api/messaging/upload`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`
    },
    body: formData
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Upload failed: ${response.statusText}`);
  }

  const data = await response.json();
  return data.url;
};
