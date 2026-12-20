import { opsStore } from '../../services/opsStore';
import { useAuth } from '../auth';
import { useAdminOps } from './AdminContext';

const BADGE_STYLE: Record<string, { bg: string; color: string }> = {
  CRITICAL: { bg: '#D64045', color: '#fff' },
  ALTERNATIVE: { bg: '#E8A317', color: '#1b1400' },
  INFO: { bg: '#2F6FDE', color: '#fff' },
  INSUFFICIENT_DATA: { bg: '#64748B', color: '#fff' },
};

export function AdminAlertsPage() {
  const { user } = useAuth();
  const { snapshot, refresh } = useAdminOps();

  async function setStatus(id: string, status: 'acknowledged' | 'resolved') {
    if (!user) return;
    await opsStore.updateAlertStatus(id, status, {
      id: user.id,
      email: user.email,
      role: user.role,
    });
    await refresh();
  }

  return (
    <div className="space-y-4">
      <div>
        <h1
          className="m-0 text-2xl font-bold text-white"
          style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '0.06em' }}
        >
          CRITICAL ALERTS ({snapshot.alerts.length})
        </h1>
        <p className="text-xs text-slate-400">
          Acknowledge or resolve live connection alerts (recorded in Audit Logs)
        </p>
      </div>

      {snapshot.alerts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#0E1B2C] p-6 text-xs text-slate-400">
          No open alerts. Trigger a delay or simulate a missed connection to see alerts here.
        </div>
      ) : (
        <div className="space-y-2.5">
          {snapshot.alerts.map((a) => {
            const st = BADGE_STYLE[a.badge] ?? BADGE_STYLE.INFO;
            return (
              <div
                key={a.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-white/10 bg-[#0E1B2C] p-4"
              >
                <div className="min-w-[240px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold"
                      style={{ background: st.bg, color: st.color }}
                    >
                      {a.badge}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-slate-400">
                      Status: {a.status}
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-white">{a.title}</div>
                  <p className="mt-1 text-xs text-slate-300">{a.body}</p>
                </div>

                <div className="flex gap-2">
                  {a.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => setStatus(a.id, 'acknowledged')}
                      className="rounded-lg border border-white/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      Acknowledge
                    </button>
                  )}
                  {a.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => setStatus(a.id, 'resolved')}
                      className="rounded-lg bg-[#1F9D63] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
