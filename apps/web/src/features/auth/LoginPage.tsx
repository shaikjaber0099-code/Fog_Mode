import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { opsStore } from '../../services/opsStore';
import type { UserRole } from './types';

type AuthMode = 'login' | 'signup' | 'forgot';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signUp, forgotPassword, signInWithGoogle } = useAuth();

  const [portal, setPortal] = useState<UserRole>(
    location.pathname.startsWith('/admin') ? 'admin' : 'passenger',
  );
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    const err = new URLSearchParams(location.search).get('error');
    return err ? `OAuth sign-in error: ${err.replace(/_/g, ' ')}` : null;
  });
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    try {
      if (mode === 'forgot') {
        const res = await forgotPassword(email);
        if (!res.ok) setError(res.error ?? 'Could not process reset.');
        else setNotice(res.message ?? 'Reset instructions queued.');
        return;
      }

      const res =
        mode === 'signup'
          ? await signUp(email, password, name)
          : await signIn(email, password);

      if (!res.ok || !res.session) {
        setError(res.error ?? 'Authentication failed.');
        return;
      }

      const role = res.session.user.role;
      await opsStore.appendAudit({
        userId: res.session.user.id,
        userEmail: res.session.user.email,
        role,
        action: mode === 'signup' ? 'SIGNUP' : 'LOGIN',
        detail: `Signed in via ${portal} portal`,
      });
      if (portal === 'admin' && role !== 'admin') {
        navigate('/403', { replace: true });
        return;
      }
      navigate(portal === 'admin' ? '/admin' : '/app', { replace: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="relative flex min-h-screen items-center justify-center px-4 py-8"
      style={{ background: '#0B1524', color: '#F4EBD0' }}
    >
      <div
        className="w-full max-w-[440px] rounded-2xl border p-6 shadow-2xl"
        style={{
          background: 'rgba(14, 27, 44, 0.94)',
          borderColor: 'rgba(255,255,255,0.16)',
        }}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <div
              className="text-2xl font-bold tracking-[0.12em]"
              style={{ fontFamily: "'Barlow Condensed', sans-serif" }}
            >
              FOG<span style={{ color: '#60A5FA' }}> MODE</span>
            </div>
            <div className="font-mono text-[10px] opacity-70">
              CONNECTION GUARDIAN &amp; OPS CONTROL
            </div>
          </div>
          <span
            className="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold"
            style={{ background: '#E8A317', color: '#1b1400' }}
          >
            SIMULATED
          </span>
        </div>

        {/* Two clear portal entries */}
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/25 p-1">
          <button
            type="button"
            onClick={() => {
              setPortal('passenger');
              setError(null);
            }}
            className="rounded-lg px-3 py-2 text-xs font-bold transition"
            style={{
              background: portal === 'passenger' ? '#2F6FDE' : 'transparent',
              color: portal === 'passenger' ? '#fff' : '#cbd5e1',
            }}
          >
            Passenger login
          </button>
          <button
            type="button"
            onClick={() => {
              setPortal('admin');
              setError(null);
            }}
            className="rounded-lg px-3 py-2 text-xs font-bold transition"
            style={{
              background: portal === 'admin' ? '#E8A317' : 'transparent',
              color: portal === 'admin' ? '#1b1400' : '#cbd5e1',
            }}
          >
            Admin login
          </button>
        </div>

        <p className="mb-4 text-xs text-slate-300">
          {portal === 'admin'
            ? 'Fog Mode Ops Control Centre — requires an email in the server ADMIN_EMAILS allowlist.'
            : 'Passenger portal — track connections, fog risk, custom journeys & backup seats.'}
        </p>

        {/* Google OAuth */}
        <button
          type="button"
          onClick={() => signInWithGoogle(portal)}
          className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/15"
        >
          <span>G</span>
          <span>Sign in with Google</span>
        </button>

        <div className="mb-3 flex items-center gap-2 text-[10px] uppercase tracking-wider text-slate-400">
          <span className="h-px flex-1 bg-white/15" />
          <span>or email</span>
          <span className="h-px flex-1 bg-white/15" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <label className="block text-[11px] font-semibold text-slate-300">
              Full name
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Shaik Rahman"
                className="mt-1 w-full rounded-xl border border-white/20 bg-black/30 px-3 py-2 text-xs text-white outline-none focus:border-[#60A5FA]"
              />
            </label>
          )}

          <label className="block text-[11px] font-semibold text-slate-300">
            Email address
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={portal === 'admin' ? 'admin@fogmode.in' : 'passenger@example.com'}
              className="mt-1 w-full rounded-xl border border-white/20 bg-black/30 px-3 py-2 text-xs text-white outline-none focus:border-[#60A5FA]"
            />
          </label>

          {mode !== 'forgot' && (
            <label className="block text-[11px] font-semibold text-slate-300">
              Password
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1 w-full rounded-xl border border-white/20 bg-black/30 px-3 py-2 text-xs text-white outline-none focus:border-[#60A5FA]"
              />
            </label>
          )}

          {error && (
            <div className="rounded-lg border border-red-400/50 bg-red-500/15 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl px-4 py-2.5 text-xs font-bold transition disabled:opacity-50"
            style={{
              background: portal === 'admin' ? '#E8A317' : '#2F6FDE',
              color: portal === 'admin' ? '#1b1400' : '#fff',
            }}
          >
            {busy
              ? 'Please wait…'
              : mode === 'signup'
                ? 'Create account'
                : mode === 'forgot'
                  ? 'Send reset link'
                  : portal === 'admin'
                    ? 'Sign in to Ops Control Centre'
                    : 'Sign in to Passenger Portal'}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px] text-slate-300">
          {mode !== 'signup' ? (
            <button type="button" onClick={() => setMode('signup')} className="hover:underline">
              Create account
            </button>
          ) : (
            <button type="button" onClick={() => setMode('login')} className="hover:underline">
              Back to login
            </button>
          )}

          {mode !== 'forgot' ? (
            <button type="button" onClick={() => setMode('forgot')} className="hover:underline">
              Forgot password?
            </button>
          ) : (
            <button type="button" onClick={() => setMode('login')} className="hover:underline">
              Back to login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
