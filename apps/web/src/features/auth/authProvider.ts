import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from './supabaseClient';
import type { AuthProvider, AuthResult, AuthSession, AuthUser, UserRole } from './types';

function getAdminEmails(): Set<string> {
  const raw =
    (import.meta.env.ADMIN_EMAILS as string | undefined) ||
    (import.meta.env.VITE_ADMIN_EMAILS as string | undefined) ||
    'admin@fogmode.in,ops@fogmode.in';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

function sanitize(s: string): string {
  return s.replace(/[<>&"'`]/g, '').trim().slice(0, 60);
}

export function mapSupabaseSession(sbSession: Session | null): AuthSession | null {
  if (!sbSession?.user?.email) return null;
  const email = sbSession.user.email.toLowerCase();
  const role: UserRole = getAdminEmails().has(email) ? 'admin' : 'passenger';
  const metaName =
    (sbSession.user.user_metadata?.full_name as string | undefined) ||
    (sbSession.user.user_metadata?.name as string | undefined) ||
    email.split('@')[0];

  const user: AuthUser = {
    id: sbSession.user.id,
    email,
    name: sanitize(metaName) || email.split('@')[0],
    avatarUrl: null,
    role,
    provider: 'email',
  };

  const now = Math.floor(Date.now() / 1000);
  return {
    user,
    issuedAt: now,
    expiresAt: sbSession.expires_at ?? now + 3600,
  };
}

export const authProvider: AuthProvider = {
  async getSession(): Promise<AuthSession | null> {
    const sb = getSupabaseClient();
    if (!sb) return null;
    const { data, error } = await sb.auth.getSession();
    if (error || !data.session) return null;
    return mapSupabaseSession(data.session);
  },

  async signIn(email: string, password: string): Promise<AuthResult> {
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: false, error: 'Supabase is not configured (missing VITE_SUPABASE_ANON_KEY).' };
    }
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await sb.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    const session = mapSupabaseSession(data.session);
    if (!session) {
      return { ok: false, error: 'Unable to establish session.' };
    }
    return { ok: true, session };
  },

  async signUp(email: string, password: string, name: string): Promise<AuthResult> {
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: false, error: 'Supabase is not configured (missing VITE_SUPABASE_ANON_KEY).' };
    }
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = sanitize(name) || cleanEmail.split('@')[0];
    const { data, error } = await sb.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { full_name: cleanName },
      },
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    const session = mapSupabaseSession(data.session);
    if (!session) {
      return {
        ok: true,
        message: 'Account created. Check your email to confirm your account, then sign in.',
      };
    }
    return { ok: true, session };
  },

  async signOut(): Promise<void> {
    const sb = getSupabaseClient();
    if (!sb) return;
    await sb.auth.signOut();
  },

  async forgotPassword(email: string): Promise<AuthResult> {
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: false, error: 'Supabase is not configured (missing VITE_SUPABASE_ANON_KEY).' };
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Enter a valid email address.' };
    }
    const { error } = await sb.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return {
      ok: true,
      message: 'Password reset instructions sent to your email.',
    };
  },

  requireRole(role, session): boolean {
    if (!session) return false;
    if (role === 'admin') return session.user.role === 'admin';
    return true;
  },
};
