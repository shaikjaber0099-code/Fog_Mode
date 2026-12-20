import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authProvider, mapSupabaseSession } from './authProvider';
import { getSupabaseClient } from './supabaseClient';
import type { AuthResult, AuthSession, AuthUser, UserRole } from './types';

interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string, name: string) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  signOut: () => Promise<void>;
  forgotPassword: (email: string) => Promise<AuthResult>;
  hasRole: (role: UserRole) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    authProvider
      .getSession()
      .then((s) => {
        if (!active) return;
        setSession(s);
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const sb = getSupabaseClient();
    const sub = sb?.auth.onAuthStateChange((_event, nextSession) => {
      mapSupabaseSession(nextSession).then((mapped) => {
        if (active) setSession(mapped);
      });
    });

    return () => {
      active = false;
      sub?.data.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await authProvider.signIn(email, password);
    if (res.ok && res.session) setSession(res.session);
    return res;
  }, []);

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    const res = await authProvider.signUp(email, password, name);
    if (res.ok && res.session) setSession(res.session);
    return res;
  }, []);

  const signOut = useCallback(async () => {
    await authProvider.signOut();
    setSession(null);
  }, []);

  const forgotPassword = useCallback(
    (email: string) => authProvider.forgotPassword(email),
    [],
  );

  const signInWithGoogle = useCallback(() => authProvider.signInWithGoogle(), []);

  const hasRole = useCallback(
    (role: UserRole) => authProvider.requireRole(role, session),
    [session],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      forgotPassword,
      hasRole,
    }),
    [session, loading, signIn, signUp, signInWithGoogle, signOut, forgotPassword, hasRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
