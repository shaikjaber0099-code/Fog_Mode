import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';

export function ForbiddenPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  return (
    <div
      className="flex min-h-screen items-center justify-center px-4"
      style={{ background: '#0B1524', color: '#F4EBD0' }}
    >
      <div className="w-full max-w-[440px] rounded-2xl border border-red-400/35 bg-[#132236] p-6 shadow-2xl">
        <span className="rounded-full bg-[#D64045] px-2.5 py-0.5 font-mono text-[10px] font-bold text-white">
          HTTP 403 · NOT AUTHORISED
        </span>
        <h1
          className="mt-3 text-3xl font-bold text-white"
          style={{ fontFamily: "'Barlow Condensed', sans-serif" }}
        >
          Access restricted to Ops Admins
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          {user
            ? `Signed in as ${user.email} (role: ${user.role}). Only emails in the server ADMIN_EMAILS allowlist can access Fog Mode Ops Control Centre.`
            : 'You do not have permission to view this portal.'}
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/app', { replace: true })}
            className="rounded-xl bg-[#2F6FDE] px-4 py-2 text-xs font-bold text-white"
          >
            Go to Passenger Portal
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              navigate('/login', { replace: true });
            }}
            className="rounded-xl border border-white/25 px-4 py-2 text-xs font-semibold text-white"
          >
            Switch account
          </button>
        </div>
      </div>
    </div>
  );
}
