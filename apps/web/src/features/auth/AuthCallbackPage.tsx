import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (session) {
      if (session.user.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/live', { replace: true });
      }
      return;
    }

    const timer = window.setTimeout(() => setTimedOut(true), 4000);
    return () => window.clearTimeout(timer);
  }, [loading, session, navigate]);

  const monoStyle = { fontFamily: "'IBM Plex Mono', monospace" };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#16181a] px-4 text-[#e5e7eb]">
      <div className="w-full max-w-[400px] rounded-[4px] border border-[#2d3136] bg-[#1d2023] p-6 text-center" style={monoStyle}>
        {!timedOut ? (
          <>
            <div className="mb-2 text-xs font-bold uppercase tracking-widest text-[#E8A317]">
              SIGNING IN WITH GOOGLE
            </div>
            <p className="text-xs text-[#9ca3af]">
              Verifying session and station permissions…
            </p>
          </>
        ) : (
          <>
            <div className="mb-2 text-xs font-bold uppercase tracking-widest text-[#ef4444]">
              SESSION NOT FOUND
            </div>
            <p className="mb-4 text-xs text-[#9ca3af]">
              Could not complete Google sign-in. Please try again.
            </p>
            <button
              type="button"
              onClick={() => navigate('/login', { replace: true })}
              className="rounded-[4px] px-4 py-2 text-xs font-bold uppercase tracking-wider"
              style={{ background: '#E8A317', color: '#16181a' }}
            >
              Back to login
            </button>
          </>
        )}
      </div>
    </div>
  );
}
