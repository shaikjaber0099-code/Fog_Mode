import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import type { UserRole } from './types';

type AuthMode = 'login' | 'signup';

function GoogleLogoSvg() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signUp, signInWithGoogle } = useAuth();

  const [portal, setPortal] = useState<UserRole>(() => {
    const p = new URLSearchParams(location.search).get('portal');
    if (p === 'admin' || location.pathname.startsWith('/admin')) return 'admin';
    return 'passenger';
  });
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const monoStyle = { fontFamily: "'IBM Plex Mono', monospace" };
  const headingStyle = { fontFamily: "'Barlow Condensed', sans-serif" };

  async function handleGoogleLogin() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        setError(res.error ?? 'Could not start Google sign-in.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCredentialSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === 'signup' && password.length < 8) {
      setError('Password must be 8+ characters.');
      return;
    }

    setBusy(true);
    try {
      const res =
        mode === 'signup'
          ? await signUp(email, password, name)
          : await signIn(email, password);

      if (!res.ok) {
        setError(res.error ?? 'Invalid email or password.');
        return;
      }

      if (!res.session) {
        setNotice(res.message ?? 'Check your email to confirm your account, then sign in.');
        return;
      }

      if (portal === 'admin' && res.session.user.role !== 'admin') {
        navigate('/403', { replace: true });
        return;
      }

      navigate(portal === 'admin' ? '/admin' : '/live', { replace: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#16181a] px-4 py-8 text-[#e5e7eb]">
      <div className="w-full max-w-[420px]">
        <div
          className="rounded-[4px] border border-[#2d3136] bg-[#1d2023] p-6"
          style={portal === 'admin' ? { borderTopWidth: '3px', borderTopColor: '#E8A317' } : undefined}
        >
          {/* Underlined portal tabs */}
          <div className="mb-5 flex gap-6 border-b border-[#2d3136]" style={monoStyle}>
            <button
              type="button"
              onClick={() => {
                setPortal('passenger');
                setError(null);
                setNotice(null);
              }}
              className={`border-b-2 pb-2 text-xs font-semibold uppercase tracking-wider transition ${
                portal === 'passenger'
                  ? 'border-[#E8A317] text-white'
                  : 'border-transparent text-[#9ca3af] hover:text-white'
              }`}
            >
              Passenger
            </button>
            <button
              type="button"
              onClick={() => {
                setPortal('admin');
                setMode('login');
                setError(null);
                setNotice(null);
              }}
              className={`border-b-2 pb-2 text-xs font-semibold uppercase tracking-wider transition ${
                portal === 'admin'
                  ? 'border-[#E8A317] text-white'
                  : 'border-transparent text-[#9ca3af] hover:text-white'
              }`}
            >
              Admin
            </button>
          </div>

          {portal === 'admin' ? (
            <div className="mb-5">
              <div className="mb-1 flex items-center gap-2 text-[#E8A317]">
                <Lock className="h-4 w-4" />
                <span className="text-[11px] font-semibold uppercase tracking-widest" style={monoStyle}>
                  Authorised personnel only
                </span>
              </div>
              <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-white" style={headingStyle}>
                OPS CONTROL CENTRE
              </h1>
              <p className="mt-1 text-[11px] text-[#9ca3af]" style={monoStyle}>
                Sign in with your administrator credentials.
              </p>
            </div>
          ) : (
            <div className="mb-5">
              <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-white" style={headingStyle}>
                FOG MODE · PASSENGER LOGIN
              </h1>
              <p className="m-0 text-[11px] text-[#9ca3af]" style={monoStyle}>
                CONNECTION GUARDIAN · SIMULATED TIMETABLE
              </p>
            </div>
          )}

          {/* Google OAuth only on Passenger portal */}
          {portal === 'passenger' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleLogin}
                className="mb-4 flex w-full items-center justify-center gap-2.5 rounded-[4px] border border-[#d1d5db] bg-white px-4 py-2.5 text-xs font-semibold text-[#16181a] hover:bg-[#f3f4f6] disabled:opacity-50"
              >
                <GoogleLogoSvg />
                <span>{busy ? 'Redirecting to Google…' : 'Continue with Google'}</span>
              </button>

              <div
                className="mb-4 flex items-center gap-2 text-[10px] uppercase tracking-wider text-[#6b7280]"
                style={monoStyle}
              >
                <span className="h-px flex-1 bg-[#2d3136]" />
                <span>or email</span>
                <span className="h-px flex-1 bg-[#2d3136]" />
              </div>
            </>
          )}

          {/* Email + Password credentials for both Admin and Passenger */}
          <form onSubmit={handleCredentialSubmit} className="space-y-3">
            {mode === 'signup' && (
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]" style={monoStyle}>
                {portal === 'admin' ? 'Admin username' : 'Full name'}
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={portal === 'admin' ? 'Ops username' : 'Passenger name'}
                  className="mt-1 w-full rounded-[4px] border border-[#2d3136] bg-[#16181a] px-3 py-2 text-xs text-white outline-none focus:border-[#E8A317]"
                />
              </label>
            )}

            <label className="block text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]" style={monoStyle}>
              Email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@organisation.org"
                className="mt-1 w-full rounded-[4px] border border-[#2d3136] bg-[#16181a] px-3 py-2 text-xs text-white outline-none focus:border-[#E8A317]"
              />
            </label>

            <label className="block text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]" style={monoStyle}>
              <div className="flex items-center justify-between">
                <span>Password</span>
                {mode === 'signup' && (
                  <span className="text-[10px] normal-case text-[#6b7280]">8+ characters</span>
                )}
              </div>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signup' ? 8 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-[4px] border border-[#2d3136] bg-[#16181a] px-3 py-2 pr-9 text-xs text-white outline-none focus:border-[#E8A317]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9ca3af] hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            {error && (
              <div
                className="rounded-[4px] border border-[#dc2626] bg-[#7f1d1d]/30 px-3 py-2 text-xs text-[#fecaca]"
                style={monoStyle}
              >
                {error}
              </div>
            )}
            {notice && (
              <div
                className="rounded-[4px] border border-[#16a34a] bg-[#14532d]/30 px-3 py-2 text-xs text-[#bbf7d0]"
                style={monoStyle}
              >
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-[4px] px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition disabled:opacity-50"
              style={{
                ...monoStyle,
                background: '#E8A317',
                color: '#16181a',
              }}
            >
              {busy
                ? 'Signing in…'
                : portal === 'admin'
                  ? mode === 'signup'
                    ? 'Create admin account'
                    : 'Enter Control Room'
                  : mode === 'signup'
                    ? 'Create account'
                    : 'Sign in with email'}
            </button>
          </form>

          <div
            className="mt-4 flex items-center justify-between border-t border-[#2d3136] pt-3 text-[11px] text-[#9ca3af]"
            style={monoStyle}
          >
            <button
              type="button"
              onClick={() => {
                setMode((m) => (m === 'login' ? 'signup' : 'login'));
                setError(null);
                setNotice(null);
              }}
              className="hover:text-white hover:underline"
            >
              {portal === 'admin'
                ? mode === 'login'
                  ? 'Create admin account'
                  : 'Back to admin sign in'
                : mode === 'login'
                  ? 'Need an account? Sign up'
                  : 'Already have an account? Sign in'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
