import { useState } from 'react';
import { Lock } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import type { UserRole } from './types';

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
  const location = useLocation();
  const { signInWithGoogle } = useAuth();

  const [portal, setPortal] = useState<UserRole>(() => {
    const p = new URLSearchParams(location.search).get('portal');
    if (p === 'admin' || location.pathname.startsWith('/admin')) return 'admin';
    return 'passenger';
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const monoStyle = { fontFamily: "'IBM Plex Mono', monospace" };
  const headingStyle = { fontFamily: "'Barlow Condensed', sans-serif" };

  async function handleGoogleLogin() {
    setError(null);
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
                setError(null);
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
                Sign in with an authorised Google account to access operations.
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

          {error && (
            <div
              className="mb-4 rounded-[4px] border border-[#dc2626] bg-[#7f1d1d]/30 px-3 py-2 text-xs text-[#fecaca]"
              style={monoStyle}
            >
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleLogin}
            className="flex w-full items-center justify-center gap-2.5 rounded-[4px] border border-[#d1d5db] bg-white px-4 py-2.5 text-xs font-semibold text-[#16181a] hover:bg-[#f3f4f6] disabled:opacity-50"
          >
            <GoogleLogoSvg />
            <span>{busy ? 'Redirecting to Google…' : 'Continue with Google'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
