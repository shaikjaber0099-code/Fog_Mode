import { useNetworkExtension } from '../../context/NetworkExtensionContext';
import { getAvailabilitySourceMode } from '../backup-seat-finder';
import { journeyProvider } from '../custom-journey';
import { useAdminOps } from './AdminContext';

export function AdminProviderHealthPage() {
  const { dataSource } = useNetworkExtension();
  const { snapshot } = useAdminOps();

  const providers = [
    { name: 'SimulationProvider (@fog-mode/shared)', mode: 'SIMULATED', status: 'HEALTHY', detail: 'Deterministic risk, hysteresis, and alert engine' },
    { name: 'RailDataSource (Network Extension)', mode: dataSource.mode.toUpperCase(), status: 'HEALTHY', detail: `${dataSource.registry.stations.length} stations · ${dataSource.registry.trains.length} trains` },
    { name: 'BackupAvailabilityProvider', mode: getAvailabilitySourceMode().toUpperCase(), status: 'HEALTHY', detail: 'AVAILABILITY_SOURCE=mock|api (7m cache)' },
    { name: 'CustomJourneyProvider', mode: journeyProvider.mode.toUpperCase(), status: 'HEALTHY', detail: 'JOURNEY_SOURCE=mock|api' },
    { name: 'OpsStore Adapter', mode: snapshot.storeMode.toUpperCase(), status: 'HEALTHY', detail: 'OPS_STORE=mock|dynamodb (5s sync)' },
  ];

  return (
    <div className="space-y-4">
      <h1 className="m-0 text-2xl font-bold text-white" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
        PROVIDER HEALTH
      </h1>
      <div className="grid gap-3 md:grid-cols-2">
        {providers.map((p) => (
          <div key={p.name} className="rounded-2xl border border-white/10 bg-[#0E1B2C] p-4">
            <div className="flex items-center justify-between">
              <b className="text-sm text-white">{p.name}</b>
              <span className="rounded-full bg-[#1F9D63] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                {p.status}
              </span>
            </div>
            <div className="mt-1 font-mono text-[11px] text-[#60A5FA]">Mode: {p.mode}</div>
            <div className="mt-1 text-xs text-slate-400">{p.detail}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAnalyticsPage() {
  const { snapshot } = useAdminOps();
  const total = snapshot.journeys.length || 1;
  const counts = {
    SAFE: snapshot.journeys.filter((j) => j.evaluation.status === 'SAFE').length,
    AT_RISK: snapshot.journeys.filter((j) => j.evaluation.status === 'AT_RISK').length,
    CRITICAL: snapshot.journeys.filter((j) => j.evaluation.status === 'CRITICAL').length,
    INSUFFICIENT_DATA: snapshot.journeys.filter((j) => j.evaluation.status === 'INSUFFICIENT_DATA').length,
  };

  return (
    <div className="space-y-4">
      <h1 className="m-0 text-2xl font-bold text-white" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
        OPERATIONS ANALYTICS
      </h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(counts).map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-white/10 bg-[#0E1B2C] p-4">
            <div className="font-mono text-[10px] text-slate-400">{k}</div>
            <div className="mt-1 font-mono text-2xl font-bold text-white">{v}</div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-[#60A5FA]" style={{ width: `${Math.round((v / total) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAuditLogsPage() {
  const { snapshot, refresh } = useAdminOps();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="m-0 text-2xl font-bold text-white" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
          AUDIT LOGS ({snapshot.auditLogs.length})
        </h1>
        <button
          type="button"
          onClick={refresh}
          className="rounded-lg border border-white/20 px-3 py-1.5 font-mono text-xs text-white"
        >
          Refresh
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0E1B2C]">
        {snapshot.auditLogs.length === 0 ? (
          <div className="p-6 text-xs text-slate-400">
            No audit events yet. Actions like login, logout, add train, inject delay, and resolve alert are logged here.
          </div>
        ) : (
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase text-slate-400">
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">User</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Detail</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.auditLogs.map((l) => (
                <tr key={l.id} className="border-b border-white/10">
                  <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400">
                    {new Date(l.atUtc).toLocaleTimeString()}
                  </td>
                  <td className="px-4 py-2.5 text-white">
                    {l.userEmail} <span className="font-mono text-[10px] text-slate-400">({l.role})</span>
                  </td>
                  <td className="px-4 py-2.5 font-mono font-bold text-[#E8A317]">{l.action}</td>
                  <td className="px-4 py-2.5 text-slate-300">{l.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const { snapshot, refresh } = useAdminOps();

  return (
    <div className="space-y-4">
      <h1 className="m-0 text-2xl font-bold text-white" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
        SYSTEM SETTINGS
      </h1>
      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#0E1B2C] p-4 text-xs text-slate-300">
        <div>
          <b className="text-white">Role Assignment Policy:</b> Server-side only via <code>ADMIN_EMAILS</code> allowlist in backend env. Browser-sent roles are never trusted.
        </div>
        <div>
          <b className="text-white">Ops Store Adapter:</b> <code>OPS_STORE={snapshot.storeMode}</code> (swappable between <code>mock</code> and <code>dynamodb</code>).
        </div>
        <div>
          <b className="text-white">Sync Cadence:</b> 5-second live polling + instant local event subscription.
        </div>
        <button
          type="button"
          onClick={refresh}
          className="rounded-xl bg-[#2F6FDE] px-4 py-2 text-xs font-bold text-white"
        >
          Force Sync Now
        </button>
      </section>
    </div>
  );
}
