"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useAuth as useClerkAuth, useClerk, useUser } from "@clerk/nextjs";
import { MusicUser } from "@/types/music";
import { apiFetch, ApiError } from "@/lib/api/client";

interface AuthContextType {
  user: MusicUser | null;
  isLoading: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  /** Exchanges a Clerk JWT token for an HttpOnly session cookie. */
  loginWithGoogle: (idToken: string) => Promise<MusicUser>;
  /** Read-only demo session issued by the server. */
  loginAsGuest: () => Promise<MusicUser>;
  /** @deprecated Alias of loginAsGuest, kept for backwards compatibility. */
  login: (userData?: Partial<MusicUser>) => Promise<MusicUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const DEFAULT_AVATAR = "https://cdn-icons-png.flaticon.com/512/149/149071.png";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<MusicUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const { isLoaded: clerkLoaded, isSignedIn, getToken } = useClerkAuth();
  const { user: clerkUser } = useUser();
  const clerk = useClerk();
  const syncedClerkIdRef = useRef<string | null>(null);

  /**
   * The session lives in an HttpOnly cookie verified by the API.
   */
  useEffect(() => {
    let cancelled = false;

    const loadSession = async () => {
      try {
        const data = await apiFetch<{ user?: MusicUser }>("/api/auth/session", {
          cache: "no-store",
        });
        if (!cancelled && data?.user) {
          setUser(data.user);
        } else if (!cancelled) {
          setUser(null);
        }
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void loadSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const loginWithGoogle = useCallback(async (idToken: string): Promise<MusicUser> => {
    setIsLoading(true);
    try {
      const data = await apiFetch<{ user?: MusicUser; message?: string }>("/api/auth/session", {
        method: "POST",
        body: JSON.stringify({ idToken, clerkToken: idToken }),
      });

      if (!data?.user) {
        throw new Error(data?.message || "Sign-in failed");
      }

      const authenticated = data.user;
      setUser(authenticated);
      return authenticated;
    } catch (err) {
      if (err instanceof ApiError) {
        throw new Error(err.message || "Sign-in failed");
      }
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Automatically exchange Clerk sign-in for an app session cookie
  useEffect(() => {
    if (!clerkLoaded || !isSignedIn || !clerkUser) {
      syncedClerkIdRef.current = null;
      return;
    }

    if (user && user.user_id === clerkUser.id) return;
    if (syncedClerkIdRef.current === clerkUser.id) return;

    syncedClerkIdRef.current = clerkUser.id;
    let cancelled = false;

    (async () => {
      try {
        const token = await getToken();
        if (!token || cancelled) return;
        await loginWithGoogle(token);
      } catch {
        syncedClerkIdRef.current = null;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clerkLoaded, isSignedIn, clerkUser, user, getToken, loginWithGoogle]);

  const loginAsGuest = useCallback(async (): Promise<MusicUser> => {
    setIsLoading(true);
    try {
      const data = await apiFetch<{ user?: MusicUser; message?: string }>("/api/auth/guest", {
        method: "POST",
      });
      if (!data?.user) {
        throw new Error(data?.message || "Guest access is unavailable");
      }
      const guest = data.user;
      setUser(guest);
      return guest;
    } catch (err) {
      if (err instanceof ApiError) {
        throw new Error(err.message || "Guest access is unavailable");
      }
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const login = useCallback(
    async (_userData?: Partial<MusicUser>): Promise<MusicUser> => loginAsGuest(),
    [loginAsGuest]
  );

  const logout = useCallback(() => {
    syncedClerkIdRef.current = null;
    setUser(null);
    if (isSignedIn) {
      void clerk.signOut().catch(() => undefined);
    }
    void apiFetch("/api/auth/session", {
      method: "DELETE",
      keepalive: true,
    }).catch(() => undefined);
  }, [clerk, isSignedIn]);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user?: MusicUser }>("/api/auth/session", {
        cache: "no-store",
      });
      if (data?.user) setUser(data.user);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
      }
    }
  }, []);

  const isSuperAdmin = user?.role === "superadmin";
  const isAdmin = isSuperAdmin || user?.role === "admin";

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAdmin,
        isSuperAdmin,
        loginWithGoogle,
        loginAsGuest,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
