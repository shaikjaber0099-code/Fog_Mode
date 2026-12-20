import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import type { UserRole } from './types';

type AuthMode = 'login' | 'signup' | 'forgot';

const SAMPLE_BOARD_TRAINS = [
  { no: '12728', name: 'GODAVARI EXP', route: 'SC - BZA', dep: '18:00', status: 'ON TIME', fog: false },
  { no: '12622', name: 'TAMIL NADU EXP', route: 'BZA - MAS', dep: '18:45', status: '+18M', fog: false },
  { no: '12723', name: 'TELANGANA EXP', route: 'SC - NDLS', dep: '19:15', status: 'FOG +42M', fog: true },
  { no: '12004', name: 'LKO SHATABDI', route: 'LKO - NDLS', dep: '19:40', status: 'FOG +25M', fog: true },
];

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signUp, forgotPassword } = useAuth();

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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === 'signup' && password.length < 8) {
      setError('Password must be 8+ characters.');
      return;
    }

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
        setError(res.error ?? 'Wrong password or account not found.');
        return;
      }

      const role = res.session.user.role;
      if (portal === 'admin' && role !== 'admin') {
        navigate('/403', { replace: true });
        return;
      }
      navigate(portal === 'admin' ? '/admin' : '/app', { replace: true });
    } finally {
      setBusy(false);
    }
  }

  const formCard = (
    <div
      className="w-full rounded-[4px] border border-[#2d3136] bg-[#1d2023] p-6"
      style={portal === 'admin' ? { borderTop: '2px solid #E8A317' } : undefined}
    >
      {/* Simple underlined text tabs */}
      <div className="mb-5 flex gap-6 border-b border-[#2d3136]">
        <button
          type="button"
          onClick={() => {
            setPortal('passenger');
            setError(null);
          }}
          className="pb-2 text-xs font-semibold tracking-wider uppercase"
          style={{
            ...monoStyle,
            color: portal === 'passenger' ? '#f4f4f5' : '#8b9199',
            borderBottom: portal === 'passenger' ? '2px solid #E8A317' : '2px solid transparent',
            marginBottom: '-1px',
          }}
        >
          Passenger
        </button>
        <button
          type="button"
          onClick={() => {
            setPortal('admin');
            setError(null);
          }}
          className="pb-2 text-xs font-semibold tracking-wider uppercase"
          style={{
            ...monoStyle,
            color: portal === 'admin' ? '#f4f4f5' : '#8b9199',
            borderBottom: portal === 'admin' ? '2px solid #E8A317' : '2px solid transparent',
            marginBottom: '-1px',
          }}
        >
          Admin
        </button>
      </div>

      {portal === 'admin' ? (
        <div className="mb-4 flex items-center gap-2 text-[#e5e7eb]">
          <Lock className="h-4 w-4 text-[#E8A317]" />
          <div>
            <h1 className="m-0 text-xl font-bold uppercase tracking-wide text-white" style={headingStyle}>
              Authorised personnel only
            </h1>
            <p className="m-0 text-[11px] text-[#9ca3af]" style={monoStyle}>
              FOG MODE OPS · RAILWAY CONTROL ROOM
            </p>
          </div>
        </div>
      ) : (
        <div className="mb-4">
          <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-white" style={headingStyle}>
            FOG MODE · PASSENGER LOGIN
          </h1>
          <p className="m-0 text-[11px] text-[#9ca3af]" style={monoStyle}>
            CONNECTION GUARDIAN · SIMULATED TIMETABLE
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        {mode === 'signup' && (
          <label className="block text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]" style={monoStyle}>
            Full name
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Passenger name"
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

        {mode !== 'forgot' && (
          <label className="block text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]" style={monoStyle}>
            <div className="flex items-center justify-between">
              <span>Password</span>
              <span className="text-[10px] normal-case text-[#6b7280]">8+ characters</span>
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
        )}

        {error && (
          <div className="rounded-[4px] border border-[#dc2626] bg-[#7f1d1d]/30 px-3 py-2 text-xs text-[#fecaca]" style={monoStyle}>
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-[4px] border border-[#16a34a] bg-[#14532d]/30 px-3 py-2 text-xs text-[#bbf7d0]" style={monoStyle}>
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
            : mode === 'signup'
              ? 'Create account'
              : mode === 'forgot'
                ? 'Send reset'
                : portal === 'admin'
                  ? 'Enter Control Room'
                  : 'Sign in'}
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#2d3136] pt-3 text-[11px] text-[#9ca3af]" style={monoStyle}>
        {mode !== 'signup' ? (
          <button type="button" onClick={() => setMode('signup')} className="hover:text-white hover:underline">
            Create account
          </button>
        ) : (
          <button type="button" onClick={() => setMode('login')} className="hover:text-white hover:underline">
            Back to login
          </button>
        )}

        {mode !== 'forgot' ? (
          <button type="button" onClick={() => setMode('forgot')} className="hover:text-white hover:underline">
            Forgot password?
          </button>
        ) : (
          <button type="button" onClick={() => setMode('login')} className="hover:text-white hover:underline">
            Back to login
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#16181a] px-4 py-8 text-[#e5e7eb]">
      {portal === 'admin' ? (
        <div className="w-full max-w-[420px]">{formCard}</div>
      ) : (
        <div className="grid w-full max-w-[880px] gap-4 lg:grid-cols-2 lg:items-stretch">
          {/* Departure-board panel (collapses to compact strip above form on mobile) */}
          <div className="flex flex-col justify-between rounded-[4px] border border-[#2d3136] bg-[#0a0b0c] p-4" style={monoStyle}>
            <div>
              <div className="mb-3 flex items-center justify-between border-b border-[#262626] pb-2">
                <span className="text-xs font-bold tracking-widest text-[#F59E0B]">
                  DEPARTURES · SIMULATED
                </span>
                <span className="text-[11px] text-[#9ca3af]">17:00 IST</span>
              </div>

              <div className="space-y-2 text-xs">
                {SAMPLE_BOARD_TRAINS.map((t, idx) => (
                  <div
                    key={t.no}
                    className={`items-center justify-between gap-2 border-b border-[#1c1c1c] pb-2 ${idx >= 2 ? 'hidden lg:flex' : 'flex'}`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#F59E0B]">
                        {t.no} {t.name}
                      </div>
                      <div className="text-[10px] text-[#737373]">
                        {t.route} · DEP {t.dep}
                      </div>
                    </div>
                    <span
                      className="shrink-0 rounded-[2px] px-1.5 py-0.5 text-[10px] font-bold"
                      style={{
                        background: t.fog ? '#7f1d1d' : '#14532d',
                        color: t.fog ? '#fecaca' : '#bbf7d0',
                      }}
                    >
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 hidden border-t border-[#262626] pt-2 text-[10px] text-[#737373] lg:block">
              STATIC SAMPLE DISPLAY · NOT OFFICIAL LIVE RAILWAY DATA
            </div>
          </div>

          {formCard}
        </div>
      )}
    </div>
  );
}
