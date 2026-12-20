import { useNavigate } from 'react-router-dom';
import { useNetworkExtension } from '../../context/NetworkExtensionContext';
import { StatusBadge } from '../../components/StatusBadge';
import { useAdminOps } from './AdminContext';

export function AdminOverviewPage() {
  const navigate = useNavigate();
  const { dataSource } = useNetworkExtension();
  const { snapshot, loading, error, refresh } = useAdminOps();

  const activeJourneys = snapshot.journeys.length;
  const trainsRunning = dataSource.registry.trains.length + snapshot.trains.length;
  const atRiskCount = snapshot.journeys.filter(
    (j) => j.evaluation.status === 'AT_RISK' || j.evaluation.status === 'CRITICAL',
  ).length;
  const criticalAlerts = snapshot.alerts.filter(
    (a) => a.status === 'open' && a.badge === 'CRITICAL',
  ).length;

  const kpis = [
    { label: 'Active Journeys', value: activeJourneys, color: '#60A5FA', to: '/admin/journeys' },
    { label: 'Trains Running (Sim)', value: trainsRunning, color: '#34D399', to: '/admin/trains' },
    { label: 'Connections At Risk', value: atRiskCount, color: '#FBBF24', to: '/admin/risks' },
    { label: 'Critical Alerts', value: criticalAlerts, color: '#F87171', to: '/admin/alerts' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1
            className="m-0 text-2xl font-bold text-white"
            style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '0.06em' }}
          >
            OPERATIONS OVERVIEW
          </h1>
          <p className="text-xs text-slate-400">
            Live 5s-synced connection risk &amp; railway operations overview
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 font-mono text-xs text-white hover:bg-white/10"
        >
          Refresh now
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 p-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => navigate(k.to)}
            className="rounded-2xl border border-white/10 bg-[#0E1B2C] p-4 text-left transition hover:border-white/25"
          >
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              {k.label}
            </div>
            <div className="mt-1 font-mono text-3xl font-bold" style={{ color: k.color }}>
              {loading ? '—' : k.value}
            </div>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Live Journeys Snapshot */}
        <section className="rounded-2xl border border-white/10 bg-[#0E1B2C] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-300">
              Recent Passenger Journeys
            </h2>
            <button
              type="button"
              onClick={() => navigate('/admin/journeys')}
              className="font-mono text-[11px] text-[#60A5FA] hover:underline"
            >
              View all →
            </button>
          </div>
          {snapshot.journeys.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 p-4 text-xs text-slate-400">
              No passenger journeys registered yet. Open Passenger Portal or start monitoring a custom journey.
            </div>
          ) : (
            <div className="space-y-2">
              {snapshot.journeys.slice(0, 5).map((j) => (
                <div
                  key={j.id}
                  onClick={() => navigate('/admin/journeys')}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs hover:bg-black/35"
                >
                  <div>
                    <div className="font-semibold text-white">{j.userName}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {j.journey.trainA.trainNo} → {j.journey.interchangeCode} → {j.journey.trainB.trainNo}
                    </div>
                  </div>
                  <StatusBadge status={j.evaluation.status} size="sm" />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Live Activity Feed */}
        <section className="rounded-2xl border border-white/10 bg-[#0E1B2C] p-4">
          <h2 className="mb-3 font-mono text-xs font-bold uppercase tracking-wider text-slate-300">
            Live Activity Feed
          </h2>
          {snapshot.auditLogs.length === 0 && snapshot.alerts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 p-4 text-xs text-slate-400">
              No activity recorded yet. Admin actions and passenger alerts will appear here live.
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              {snapshot.alerts.slice(0, 4).map((a) => (
                <div key={a.id} className="rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">{a.title}</span>
                    <span className="font-mono text-[10px] text-amber-300">{a.badge}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{a.body}</div>
                </div>
              ))}
              {snapshot.auditLogs.slice(0, 4).map((l) => (
                <div key={l.id} className="rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                  <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                    <span>{l.action}</span>
                    <span>{new Date(l.atUtc).toLocaleTimeString()}</span>
                  </div>
                  <div className="mt-0.5 text-slate-200">{l.detail}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
