'use client';

import type { ReactNode } from 'react';
import { useAuth as useClerkAuth } from '@clerk/nextjs';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ROUTES } from '@veriloom/shared-config';
import type { UserRole } from '@veriloom/shared-types';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { AuthLoadingScreen } from '@/components/ui/AuthLoadingScreen';
import { DemoSwitcher } from '@/components/demo/demo-ui';
import {
  DEMO_MODE,
  demoToken,
  readStoredPersona,
  storePersona,
  type DemoPersonaId,
} from '@/lib/demo';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type AuthUser = {
  id: string;
  clerkUserId: string;
  email: string | null;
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
  refreshMe: () => Promise<string | null>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_REFRESH_MS = 50_000;

/* ------------------------------------------------------------------ */
/*  Provider                                                           */
/* ------------------------------------------------------------------ */

function ClerkAuthProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, signOut, getToken } = useClerkAuth();

  /*
   * Store Clerk callbacks in refs so their identity changes never
   * re-trigger effects or invalidate memoised callbacks.
   */
  const getTokenRef = useRef(getToken);
  const signOutRef = useRef(signOut);
  useEffect(() => { getTokenRef.current = getToken; }, [getToken]);
  useEffect(() => { signOutRef.current = signOut; }, [signOut]);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [bootstrapped, setBootstrapped] = useState(false);

  const signedIn = isLoaded && Boolean(isSignedIn);

  /* ---- helpers (stable — no Clerk deps in identity) -------------- */

  const acquireToken = useCallback(async (): Promise<string | null> => {
    try {
      const cached = await getTokenRef.current();
      if (cached) return cached;
      return (await getTokenRef.current({ skipCache: true })) ?? null;
    } catch {
      return null;
    }
  }, []);

  const fetchMe = useCallback(async (jwt: string): Promise<AuthUser> => {
    const res = await apiRequest<AuthUser>('/api/auth/me', { token: jwt });
    return res.data;
  }, []);

  /* ---- bootstrap effect ----------------------------------------- */

  useEffect(() => {
    if (!isLoaded) return;

    if (!signedIn) {
      setToken(null);
      setUser(null);
      setBootstrapped(true);
      return;
    }

    let cancelled = false;

    
    (async () => {
      try {
        let jwt = await acquireToken();
        if (cancelled || !jwt) {
          if (!cancelled) { setToken(null); setUser(null); setBootstrapped(true); }
          return;
        }

        let me: AuthUser;
        try {
          me = await fetchMe(jwt);
        } catch (err) {
          if (!(err instanceof ApiClientError) || err.status !== 401) throw err;
          const fresh = await acquireToken();
          if (!fresh || fresh === jwt || cancelled) throw err;
          jwt = fresh;
          me = await fetchMe(jwt);
        }

        if (!cancelled) {
          setToken(jwt);
          setUser(me);
        }
      } catch {
        if (!cancelled) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setBootstrapped(true);
      }
    })();

    return () => { cancelled = true; };
  }, [isLoaded, signedIn, acquireToken, fetchMe]);

  /* ---- silent token refresh ------------------------------------- */

  useEffect(() => {
    if (!signedIn) return;

    const refresh = async () => {
      const jwt = await acquireToken();
      if (jwt) setToken(jwt);
    };

    const id = window.setInterval(refresh, TOKEN_REFRESH_MS);

    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [signedIn, acquireToken]);

  /* ---- public API ----------------------------------------------- */

  const refreshMe = useCallback(async (): Promise<string | null> => {
    if (!signedIn) {
      setUser(null);
      setToken(null);
      return null;
    }
    try {
      const jwt = await acquireToken();
      if (!jwt) { setUser(null); setToken(null); return null; }
      const me = await fetchMe(jwt);
      setToken(jwt);
      setUser(me);
      return jwt;
    } catch {
      setUser(null);
      setToken(null);
      return null;
    }
  }, [signedIn, acquireToken, fetchMe]);

  const logout = useCallback(() => {
    void signOutRef.current().finally(() => {
      if (typeof window !== 'undefined') window.location.assign(ROUTES.login);
    });
  }, []);

  /* ---- context value -------------------------------------------- */

  const isLoading = !isLoaded || !bootstrapped;

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, isLoading, logout, refreshMe }),
    [user, token, isLoading, logout, refreshMe],
  );

  return (
    <AuthContext.Provider value={value}>
      {isLoading ? <AuthLoadingScreen /> : children}
    </AuthContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/*  Demo provider (NEXT_PUBLIC_DEMO_MODE=true) — no Clerk              */
/* ------------------------------------------------------------------ */

function DemoAuthProvider({ children }: { children: ReactNode }) {
  const [persona, setPersona] = useState<DemoPersonaId | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [bootstrapped, setBootstrapped] = useState(false);

  const load = useCallback(async (p: DemoPersonaId): Promise<boolean> => {
    try {
      const res = await apiRequest<AuthUser>('/api/auth/me', { token: demoToken(p) });
      setUser(res.data);
      return true;
    } catch {
      setUser(null);
      return false;
    }
  }, []);

  useEffect(() => {
    const stored = readStoredPersona();
    setPersona(stored);
    if (!stored) {
      setBootstrapped(true);
      return;
    }
    void load(stored).finally(() => setBootstrapped(true));
  }, [load]);

  const refreshMe = useCallback(async (): Promise<string | null> => {
    if (!persona) return null;
    return (await load(persona)) ? demoToken(persona) : null;
  }, [persona, load]);

  const logout = useCallback(() => {
    storePersona(null);
    window.location.assign(ROUTES.login);
  }, []);

  const token = persona ? demoToken(persona) : null;
  const value = useMemo<AuthContextValue>(
    () => ({ user, token, isLoading: !bootstrapped, logout, refreshMe }),
    [user, token, bootstrapped, logout, refreshMe],
  );

  return (
    <AuthContext.Provider value={value}>
      {bootstrapped ? (
        <>
          {children}
          <DemoSwitcher current={persona} />
        </>
      ) : (
        <AuthLoadingScreen />
      )}
    </AuthContext.Provider>
  );
}

export const AuthProvider = DEMO_MODE ? DemoAuthProvider : ClerkAuthProvider;

/* ------------------------------------------------------------------ */
/*  Hook                                                               */
/* ------------------------------------------------------------------ */

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
