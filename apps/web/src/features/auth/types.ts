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

export interface AuthResult {
  ok: boolean;
  session?: AuthSession;
  error?: string;
  message?: string;
}

export interface AuthProvider {
  getSession(): Promise<AuthSession | null>;
  signIn(email: string, password: string): Promise<AuthResult>;
  signUp(email: string, password: string, name: string): Promise<AuthResult>;
  signOut(): Promise<void>;
  forgotPassword(email: string): Promise<AuthResult>;
  signInWithGoogle(portalHint: UserRole): Promise<AuthResult>;
  requireRole(role: UserRole, session: AuthSession | null): boolean;
}
