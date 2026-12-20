import { opsStore } from '../../services/opsStore';
import { useAuth } from '../auth';
import { useAdminOps } from './AdminContext';
import { OpsStatusTag } from './OpsStatusTag';

export function AdminAlertsPage() {
  const { user } = useAuth();
  const { snapshot, refresh } = useAdminOps();
  const mono = { fontFamily: "'IBM Plex Mono', monospace" };
  const heading = { fontFamily: "'Barlow Condensed', sans-serif" };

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
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
          Critical Alerts ({snapshot.alerts.length})
        </h1>
        <p className="text-[11px] text-[#9ca3af]" style={mono}>
          ACKNOWLEDGE OR RESOLVE LIVE CONNECTION ALERTS
        </p>
      </div>

      {snapshot.alerts.length === 0 ? (
        <div className="rounded-[3px] border border-[#2e3338] bg-[#1d2023] p-5 text-xs text-[#9ca3af]" style={mono}>
          No open alerts.
        </div>
      ) : (
        <div className="divide-y divide-[#2e3338] rounded-[3px] border border-[#2e3338] bg-[#1d2023]" style={mono}>
          {snapshot.alerts.map((a) => (
            <div key={a.id} className="flex flex-wrap items-start justify-between gap-3 p-3.5 hover:bg-[#23272b]">
              <div className="min-w-[240px] flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <OpsStatusTag status={a.badge} />
                  <span className="text-[10px] uppercase text-[#9ca3af]">STATE: {a.status}</span>
                </div>
                <div className="mt-1.5 text-xs font-bold text-[#f3f4f6]">{a.title}</div>
                <p className="mt-0.5 text-[11px] text-[#9ca3af]">{a.body}</p>
              </div>

              <div className="flex gap-2">
                {a.status === 'open' && (
                  <button
                    type="button"
                    onClick={() => setStatus(a.id, 'acknowledged')}
                    className="rounded-[3px] border border-[#2e3338] bg-[#23272b] px-3 py-1 text-[11px] text-[#e5e7eb] hover:border-[#6b7280]"
                  >
                    Acknowledge
                  </button>
                )}
                {a.status !== 'resolved' && (
                  <button
                    type="button"
                    onClick={() => setStatus(a.id, 'resolved')}
                    className="rounded-[3px] bg-[#22c55e] px-3 py-1 text-[11px] font-bold text-[#16181a]"
                  >
                    Resolve
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
