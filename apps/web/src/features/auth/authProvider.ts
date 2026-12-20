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

async function resolveRole(userId: string, email: string): Promise<UserRole> {
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data } = await sb
        .from('profiles')
        .select('role')
        .eq('id', userId)
        .maybeSingle();
      if (data?.role === 'admin') return 'admin';
      if (data?.role === 'passenger') return 'passenger';
    } catch {
      // Fallback to ADMIN_EMAILS if profiles table is not queried/available
    }
  }
  return getAdminEmails().has(email) ? 'admin' : 'passenger';
}

export async function mapSupabaseSession(sbSession: Session | null): Promise<AuthSession | null> {
  if (!sbSession?.user?.email) return null;
  const email = sbSession.user.email.toLowerCase();
  const role = await resolveRole(sbSession.user.id, email);
  const metaName =
    (sbSession.user.user_metadata?.full_name as string | undefined) ||
    (sbSession.user.user_metadata?.name as string | undefined) ||
    email.split('@')[0];
  const avatarUrl =
    (sbSession.user.user_metadata?.avatar_url as string | undefined) ?? null;

  const user: AuthUser = {
    id: sbSession.user.id,
    email,
    name: sanitize(metaName) || email.split('@')[0],
    avatarUrl,
    role,
    provider: 'google',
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

  async signInWithGoogle(): Promise<AuthResult> {
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: false, error: 'Supabase is not configured (missing VITE_SUPABASE_ANON_KEY).' };
    }
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  },

  async signIn(email: string, password: string): Promise<AuthResult> {
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: false, error: 'Supabase is not configured (missing VITE_SUPABASE_ANON_KEY).' };
    }
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) return { ok: false, error: error.message };
    const session = await mapSupabaseSession(data.session);
    return session ? { ok: true, session } : { ok: false, error: 'Unable to establish session.' };
  },

  async signUp(email: string, password: string, name: string): Promise<AuthResult> {
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: false, error: 'Supabase is not configured (missing VITE_SUPABASE_ANON_KEY).' };
    }
    const { data, error } = await sb.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { full_name: sanitize(name) } },
    });
    if (error) return { ok: false, error: error.message };
    const session = await mapSupabaseSession(data.session);
    return session ? { ok: true, session } : { ok: true, message: 'Check your email to confirm.' };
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
    const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/login`,
    });
    return error ? { ok: false, error: error.message } : { ok: true, message: 'Reset email sent.' };
  },

  requireRole(role, session): boolean {
    if (!session) return false;
    if (role === 'admin') return session.user.role === 'admin';
    return true;
  },
};
