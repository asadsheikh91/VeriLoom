'use client';

import type { ReactNode } from 'react';
import { useAuth as useClerkAuth } from '@clerk/nextjs';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ROUTES } from '@skillproof/shared-config';
import type { UserRole } from '@skillproof/shared-types';
import { apiRequest } from '@/lib/api-client';

export type AuthUser = {
  id: string;
  clerkUserId: string;
  username: string | null;
  role: UserRole | null;
  roleResolved: boolean;
  onboardingCompleted: boolean;
  onboardingRequired: boolean;
  resolvedRedirect:
    | '/dashboard/individual'
    | '/dashboard/company'
    | '/dashboard/admin'
    | '/onboarding/complete-profile';
  createdAt: string;
  updatedAt: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  logout: () => void;
  refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, signOut, getToken } = useClerkAuth();

  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [meLoading, setMeLoading] = useState(false);
  const [bootstrapRetryTick, setBootstrapRetryTick] = useState(0);
  const fetchingRef = useRef(false);

  const signedIn = isLoaded && Boolean(isSignedIn);

  useEffect(() => {
    if (!isLoaded) return;

    if (!signedIn) {
      setToken(null);
      setUser(null);
      return;
    }

    let cancelled = false;

    const bootstrap = async () => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;
      setMeLoading(true);

      try {
        const sessionToken = await getToken();
        if (cancelled) {
          return;
        }
        if (!sessionToken) {
          // Clerk can return null transiently right after redirect/callback.
          // Retry bootstrap shortly instead of treating it as signed-out.
          setToken(null);
          setUser(null);
          setTimeout(() => {
            if (!cancelled) setBootstrapRetryTick((v) => v + 1);
          }, 350);
          return;
        }

        setToken(sessionToken);

        const me = await apiRequest<AuthUser>('/api/auth/me', { token: sessionToken });
        if (!cancelled) {
          setUser(me.data);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setMeLoading(false);
        }
        fetchingRef.current = false;
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, signedIn, getToken, bootstrapRetryTick]);

  const refreshMe = useCallback(async () => {
    if (!signedIn) {
      setUser(null);
      return;
    }

    setMeLoading(true);
    try {
      const sessionToken = await getToken();
      if (!sessionToken) {
        setToken(null);
        setUser(null);
        return;
      }

      setToken(sessionToken);
      const me = await apiRequest<AuthUser>('/api/auth/me', { token: sessionToken });
      setUser(me.data);
    } catch {
      setUser(null);
    } finally {
      setMeLoading(false);
    }
  }, [signedIn, getToken]);

  const logout = useCallback(() => {
    void signOut().finally(() => {
      if (typeof window !== 'undefined') window.location.assign(ROUTES.login);
    });
  }, [signOut]);

  const isLoading = !isLoaded || meLoading;

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, isLoading, logout, refreshMe }),
    [user, token, isLoading, logout, refreshMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
