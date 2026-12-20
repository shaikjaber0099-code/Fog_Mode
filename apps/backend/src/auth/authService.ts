import crypto from 'node:crypto';
import type { AuthProvider, AuthRequestContext, AuthSession, AuthUser, UserRole } from './types.js';

const COOKIE_NAME = 'fog_session';
const SESSION_TTL_SEC = 7 * 24 * 60 * 60; // 7 days
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_ATTEMPTS = 10;

// Ephemeral fallback ONLY when AUTH_SECRET is omitted in local dev
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

interface StoredUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  passwordHash: string;
  salt: string;
  provider: 'email' | 'google';
}

const usersByEmail = new Map<string, StoredUser>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getAuthSecret(): string {
  return process.env.AUTH_SECRET?.trim() || EPHEMERAL_SECRET;
}

export function getAdminAllowlist(): Set<string> {
  const raw = process.env.ADMIN_EMAILS ?? '';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

/**
 * Server-side role assignment ONLY — never trusts a role sent by the browser.
 */
export function resolveServerRole(email: string): UserRole {
  return getAdminAllowlist().has(email.trim().toLowerCase()) ? 'admin' : 'passenger';
}

export function sanitizeText(input: string, maxLen = 80): string {
  return input.replace(/[<>&"'`\x00-\x1f]/g, '').trim().slice(0, maxLen);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', getAuthSecret()).update(payloadB64).digest('base64url');
}

export function createSessionCookie(user: AuthUser): { session: AuthSession; cookie: string } {
  const now = Math.floor(Date.now() / 1000);
  const session: AuthSession = {
    user,
    issuedAt: now,
    expiresAt: now + SESSION_TTL_SEC,
  };
  const payloadB64 = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const sig = signPayload(payloadB64);
  const token = `${payloadB64}.${sig}`;
  const isProd = process.env.NODE_ENV === 'production';
  const cookie = `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SEC}${isProd ? '; Secure' : ''}`;
  return { session, cookie };
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    out[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return out;
}

export function verifySessionToken(token: string | undefined): AuthSession | null {
  if (!token) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const payloadB64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = signPayload(payloadB64);
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const session = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as AuthSession;
    const now = Math.floor(Date.now() / 1000);
    if (!session?.user?.email || session.expiresAt < now) return null;
    // Always re-verify role from server allowlist on read
    session.user.role = resolveServerRole(session.user.email);
    return session;
  } catch {
    return null;
  }
}

export function upsertOAuthUser(email: string, name: string, avatarUrl: string | null): AuthUser {
  const normEmail = email.trim().toLowerCase();
  const cleanName = sanitizeText(name || normEmail.split('@')[0] || 'Passenger', 60);
  const existing = usersByEmail.get(normEmail);
  const id = existing?.id ?? `usr-${crypto.createHash('sha256').update(normEmail).digest('hex').slice(0, 12)}`;
  if (!existing) {
    usersByEmail.set(normEmail, {
      id,
      email: normEmail,
      name: cleanName,
      avatarUrl,
      passwordHash: '',
      salt: '',
      provider: 'google',
    });
  }
  return {
    id,
    email: normEmail,
    name: cleanName,
    avatarUrl,
    role: resolveServerRole(normEmail),
    provider: 'google',
  };
}

export const authService: AuthProvider = {
  getSession(req: AuthRequestContext): AuthSession | null {
    const cookies = parseCookies(req.headers?.cookie ?? req.headers?.Cookie);
    return verifySessionToken(cookies[COOKIE_NAME]);
  },

  async signIn(emailRaw, password, ip = 'local') {
    const email = emailRaw.trim().toLowerCase();
    if (!checkRateLimit(`${ip}|${email}`)) {
      return { ok: false, status: 429, error: 'Too many login attempts. Please wait 60 seconds.' };
    }
    if (!isValidEmail(email) || typeof password !== 'string' || password.length < 6) {
      return { ok: false, status: 400, error: 'Enter a valid email and password (min 6 chars).' };
    }

    const user = usersByEmail.get(email);
    if (!user || !user.passwordHash || !verifyPassword(password, user.salt, user.passwordHash)) {
      return { ok: false, status: 401, error: 'Invalid email or password.' };
    }

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      role: resolveServerRole(user.email),
      provider: 'email',
    };
    const { session, cookie } = createSessionCookie(authUser);
    return { ok: true, session, cookie };
  },

  async signUp(emailRaw, password, nameRaw, ip = 'local') {
    const email = emailRaw.trim().toLowerCase();
    if (!checkRateLimit(`${ip}|signup|${email}`)) {
      return { ok: false, status: 429, error: 'Too many attempts. Please wait 60 seconds.' };
    }
    if (!isValidEmail(email)) {
      return { ok: false, status: 400, error: 'Invalid email address.' };
    }
    if (typeof password !== 'string' || password.length < 6) {
      return { ok: false, status: 400, error: 'Password must be at least 6 characters.' };
    }
    if (usersByEmail.has(email)) {
      return { ok: false, status: 409, error: 'Account already exists. Please sign in.' };
    }

    const cleanName = sanitizeText(nameRaw || email.split('@')[0] || 'Passenger', 60);
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);
    const id = `usr-${crypto.createHash('sha256').update(email).digest('hex').slice(0, 12)}`;

    usersByEmail.set(email, {
      id,
      email,
      name: cleanName,
      avatarUrl: null,
      passwordHash,
      salt,
      provider: 'email',
    });

    const authUser: AuthUser = {
      id,
      email,
      name: cleanName,
      avatarUrl: null,
      role: resolveServerRole(email),
      provider: 'email',
    };
    const { session, cookie } = createSessionCookie(authUser);
    return { ok: true, session, cookie };
  },

  signOut() {
    return {
      cookie: `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    };
  },

  requireRole(req, role) {
    const session = this.getSession(req);
    if (!session) {
      return { ok: false, status: 401, error: 'Authentication required.' };
    }
    if (role === 'admin' && session.user.role !== 'admin') {
      return { ok: false, status: 403, error: 'Admin role required.' };
    }
    return { ok: true, session };
  },
};
