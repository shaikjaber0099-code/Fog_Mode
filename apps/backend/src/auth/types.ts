export type UserRole = 'passenger' | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: UserRole;
  provider: 'email' | 'google';
}

export interface AuthSession {
  user: AuthUser;
  issuedAt: number;
  expiresAt: number;
}

export interface AuthRequestContext {
  method: string;
  path: string;
  query: Record<string, string | undefined>;
  body: string | null;
  headers?: Record<string, string | undefined>;
  remoteIp?: string;
}

export interface AuthProvider {
  getSession(req: AuthRequestContext): AuthSession | null;
  signIn(email: string, password: string, ip?: string): Promise<{ ok: true; session: AuthSession; cookie: string } | { ok: false; status: number; error: string }>;
  signUp(email: string, password: string, name: string, ip?: string): Promise<{ ok: true; session: AuthSession; cookie: string } | { ok: false; status: number; error: string }>;
  signOut(): { cookie: string };
  requireRole(req: AuthRequestContext, role: UserRole): { ok: true; session: AuthSession } | { ok: false; status: number; error: string };
}
