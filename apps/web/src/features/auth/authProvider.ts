import type { AuthProvider, AuthResult, AuthSession, AuthUser, UserRole } from './types';

const STATIC_SESSION_KEY = 'fogv2_auth_session';
const STATIC_USERS_KEY = 'fogv2_auth_users';

interface StaticUserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  provider: 'email' | 'google';
}

function getClientDemoAdminEmails(): Set<string> {
  const raw = (import.meta.env.VITE_ADMIN_EMAILS as string | undefined) ?? 'admin@fogmode.in,ops@fogmode.in';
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

async function hashText(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function loadStaticUsers(): Record<string, StaticUserRecord> {
  try {
    return JSON.parse(localStorage.getItem(STATIC_USERS_KEY) ?? '{}') as Record<string, StaticUserRecord>;
  } catch {
    return {};
  }
}

function saveStaticSession(user: AuthUser): AuthSession {
  const now = Math.floor(Date.now() / 1000);
  const session: AuthSession = { user, issuedAt: now, expiresAt: now + 7 * 86400 };
  localStorage.setItem(STATIC_SESSION_KEY, JSON.stringify(session));
  return session;
}

function readStaticSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STATIC_SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as AuthSession;
    if (!s?.user?.email || s.expiresAt < Math.floor(Date.now() / 1000)) return null;
    return s;
  } catch {
    return null;
  }
}

async function apiFetch(path: string, init?: RequestInit): Promise<Response | null> {
  try {
    const res = await fetch(`/api${path}`, {
      credentials: 'include',
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    // Treat 404 or non-JSON responses (e.g. Vercel SPA rewrite returning index.html) as unreachable
    const ct = res.headers.get('content-type') ?? '';
    if (res.status === 404 || !ct.includes('application/json')) return null;
    return res;
  } catch {
    return null;
  }
}

export const authProvider: AuthProvider = {
  async getSession(): Promise<AuthSession | null> {
    const res = await apiFetch('/auth/session');
    if (res && res.ok) {
      const data = (await res.json()) as { authenticated: boolean; session: AuthSession | null };
      return data.session ?? null;
    }
    return readStaticSession();
  },

  async signIn(emailRaw, password): Promise<AuthResult> {
    const email = emailRaw.trim().toLowerCase();
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res) {
      const body = (await res.json().catch(() => ({}))) as { session?: AuthSession; error?: string };
      if (!res.ok) return { ok: false, error: body.error ?? 'Login failed.' };
      return { ok: true, session: body.session };
    }

    // Static-only host fallback (when /api backend is not attached)
    const users = loadStaticUsers();
    const rec = users[email];
    const hash = await hashText(password);
    if (!rec || rec.passwordHash !== hash) {
      return { ok: false, error: 'Invalid email or password (no account found yet — use Sign up first).' };
    }
    const role: UserRole = getClientDemoAdminEmails().has(email) ? 'admin' : 'passenger';
    const session = saveStaticSession({
      id: rec.id,
      email: rec.email,
      name: rec.name,
      avatarUrl: null,
      role,
      provider: 'email',
    });
    return { ok: true, session };
  },

  async signUp(emailRaw, password, nameRaw): Promise<AuthResult> {
    const email = emailRaw.trim().toLowerCase();
    const name = sanitize(nameRaw || email.split('@')[0] || 'Passenger');
    const res = await apiFetch('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    });
    if (res) {
      const body = (await res.json().catch(() => ({}))) as { session?: AuthSession; error?: string };
      if (!res.ok) return { ok: false, error: body.error ?? 'Sign up failed.' };
      return { ok: true, session: body.session };
    }

    // Static-only host fallback
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) {
      return { ok: false, error: 'Enter a valid email and password (min 6 chars).' };
    }
    const users = loadStaticUsers();
    if (users[email]) return { ok: false, error: 'Account already exists. Please sign in.' };
    const id = `usr-${(await hashText(email)).slice(0, 12)}`;
    const passwordHash = await hashText(password);
    users[email] = { id, email, name, passwordHash, provider: 'email' };
    localStorage.setItem(STATIC_USERS_KEY, JSON.stringify(users));
    const role: UserRole = getClientDemoAdminEmails().has(email) ? 'admin' : 'passenger';
    const session = saveStaticSession({
      id,
      email,
      name,
      avatarUrl: null,
      role,
      provider: 'email',
    });
    return { ok: true, session };
  },

  async signOut(): Promise<void> {
    await apiFetch('/auth/logout', { method: 'POST' });
    localStorage.removeItem(STATIC_SESSION_KEY);
  },

  async forgotPassword(emailRaw): Promise<AuthResult> {
    const email = emailRaw.trim().toLowerCase();
    const res = await apiFetch('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    if (res) {
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      return res.ok
        ? { ok: true, message: body.message }
        : { ok: false, error: body.error ?? 'Could not send reset.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, error: 'Enter a valid email address.' };
    }
    return {
      ok: true,
      message: 'If an account exists for that email, reset instructions have been queued (simulated).',
    };
  },

  async signInWithGoogle(portalHint: UserRole): Promise<AuthResult> {
    const res = await apiFetch(`/auth/google?check=1&portal=${encodeURIComponent(portalHint)}`);
    if (!res) {
      return { ok: false, error: 'Google sign-in is not configured' };
    }
    const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !body.url) {
      return { ok: false, error: body.error ?? 'Google sign-in is not configured' };
    }
    window.location.assign(body.url);
    return { ok: true };
  },

  requireRole(role, session): boolean {
    if (!session) return false;
    if (role === 'admin') return session.user.role === 'admin';
    return true;
  },
};
