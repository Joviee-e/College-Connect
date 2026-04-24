"use client"

/**
 * usePresence Hook - Manage online/offline status with real-time updates
 */

import { useEffect, useState, useCallback, useRef } from "react";
import {
  subscribeToUserPresence,
  subscribeToMultiplePresence,
  setupPresence,
  UserPresence,
} from "@/services/firebase-messaging";
import { useAuth } from "@/hooks/use-auth";

/**
 * Hook to track a single user's presence
 */
export const usePresence = (userId: string) => {
  const [presence, setPresence] = useState<UserPresence | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const unsubscribe = subscribeToUserPresence(
      userId,
      (presence) => {
        setPresence(presence);
        setLoading(false);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [userId]);

  return { presence, loading, error };
};

/**
 * Hook to track multiple users' presence
 */
export const useMultiplePresence = (userIds: string[]) => {
  const [presenceMap, setPresenceMap] = useState<Record<string, UserPresence | null>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!userIds || userIds.length === 0) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const unsubscribe = subscribeToMultiplePresence(
      userIds,
      (map) => {
        setPresenceMap(map);
        setLoading(false);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [JSON.stringify(userIds)]); // Deep dependency on userIds

  return { presenceMap, loading, error };
};

/**
 * Hook to manage current user's presence and online status
 */
export const useCurrentUserPresence = () => {
  const { user } = useAuth();
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!user?.uid) return;

    // Setup presence on mount
    unsubscribeRef.current = setupPresence(user.uid);

    // Cleanup on unmount
    return () => {
      unsubscribeRef.current?.();
    };
  }, [user?.uid]);

  return {
    userId: user?.uid,
    isSetup: !!unsubscribeRef.current,
  };
};

/**
 * Hook to get online status boolean (easy to use)
 */
export const useIsOnline = (userId: string) => {
  const { presence } = usePresence(userId);
  return presence?.state === "online";

};

/**
 * Hook to get list of online users from multiple users
 */
export const useOnlineUsers = (userIds: string[]) => {
  const { presenceMap } = useMultiplePresence(userIds);

  return userIds.filter((userId) => presenceMap[userId]?.state === "online");
};
