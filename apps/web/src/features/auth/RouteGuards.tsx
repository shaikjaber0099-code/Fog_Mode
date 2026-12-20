import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { TicketSkeleton } from '../../components/TicketSkeleton';
import { useAuth } from './AuthContext';
import { AuthCallbackPage } from './AuthCallbackPage';
import { ForbiddenPage } from './ForbiddenPage';
import { LoginPage } from './LoginPage';

/**
 * Top-level portal & auth guard:
 * - Logged-out users see only /login
 * - /403 shows ForbiddenPage
 * - /admin/* enforces role === 'admin' (shows /403 for passengers)
 * - /app/* and existing passenger routes require authenticated session
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { session, loading, hasRole } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6" style={{ background: '#0B1524' }}>
        <div className="w-full max-w-[460px]">
          <TicketSkeleton />
        </div>
      </div>
    );
  }

  if (pathname === '/auth/callback') {
    return <AuthCallbackPage />;
  }

  if (pathname === '/403') {
    return <ForbiddenPage />;
  }

  if (!session) {
    return <LoginPage />;
  }

  if (pathname === '/login') {
    return <LoginPage />;
  }

  if (pathname.startsWith('/admin') && !hasRole('admin')) {
    return <ForbiddenPage />;
  }

  return <>{children}</>;
}
