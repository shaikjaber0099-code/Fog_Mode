import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { opsStore } from '../../services/opsStore';

export function UserHeaderChip() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  if (!user) return null;

  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'FM';

  return (
    <div className="flex items-center gap-1.5">
      {user.role === 'admin' && (
        <button
          type="button"
          onClick={() => navigate('/admin')}
          className="rounded-full px-2 py-[3px] font-mono text-[10px] font-bold tracking-wider"
          style={{ background: '#0E1B2C', color: '#E8A317', border: '1px solid #E8A317' }}
          title="Open Fog Mode Ops Control Centre"
        >
          OPS
        </button>
      )}

      <div
        className="hidden items-center gap-1.5 rounded-full border px-2 py-[2px] text-[11px] md:flex"
        style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        title={`${user.email} (${user.role})`}
      >
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user.name}
            className="h-5 w-5 rounded-full object-cover"
          />
        ) : (
          <span
            className="grid h-5 w-5 place-items-center rounded-full font-mono text-[9px] font-bold text-white"
            style={{ background: user.role === 'admin' ? '#E8A317' : '#2F6FDE' }}
          >
            {initials}
          </span>
        )}
        <span className="max-w-[90px] truncate font-medium">{user.name}</span>
      </div>

      <button
        type="button"
        onClick={async () => {
          await opsStore.appendAudit({
            userId: user.id,
            userEmail: user.email,
            role: user.role,
            action: 'LOGOUT',
            detail: 'User signed out',
          });
          await signOut();
          navigate('/login', { replace: true });
        }}
        className="rounded-full border px-2.5 py-[3px] text-[10px] font-semibold"
        style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--ink)' }}
      >
        Logout
      </button>
    </div>
  );
}
