import { useNetworkExtension } from '../../context/NetworkExtensionContext';
import { getAvailabilitySourceMode } from '../backup-seat-finder';
import { journeyProvider } from '../custom-journey';
import { useAdminOps } from './AdminContext';
import { OpsStatusTag } from './OpsStatusTag';

const mono = { fontFamily: "'IBM Plex Mono', monospace" };
const heading = { fontFamily: "'Barlow Condensed', sans-serif" };

export function AdminProviderHealthPage() {
  const { dataSource } = useNetworkExtension();
  const { snapshot } = useAdminOps();

  const providers = [
    { name: 'SimulationProvider (@fog-mode/shared)', mode: 'SIMULATED', status: 'HEALTHY', detail: 'Risk, hysteresis & alert engine' },
    { name: 'RailDataSource (Network Extension)', mode: dataSource.mode.toUpperCase(), status: 'HEALTHY', detail: `${dataSource.registry.stations.length} stations · ${dataSource.registry.trains.length} trains` },
    { name: 'BackupAvailabilityProvider', mode: getAvailabilitySourceMode().toUpperCase(), status: 'HEALTHY', detail: 'AVAILABILITY_SOURCE=mock|api (7m TTL)' },
    { name: 'CustomJourneyProvider', mode: journeyProvider.mode.toUpperCase(), status: 'HEALTHY', detail: 'JOURNEY_SOURCE=mock|api' },
    { name: 'OpsStore Adapter', mode: snapshot.storeMode.toUpperCase(), status: 'HEALTHY', detail: 'OPS_STORE=mock|dynamodb' },
  ];

  return (
    <div className="space-y-3">
      <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
        Provider Health
      </h1>
      <div className="divide-y divide-[#2e3338] rounded-[3px] border border-[#2e3338] bg-[#1d2023]" style={mono}>
        {providers.map((p) => (
          <div key={p.name} className="flex flex-wrap items-center justify-between gap-2 p-3.5">
            <div>
              <div className="text-xs font-bold text-[#f3f4f6]">{p.name}</div>
              <div className="text-[11px] text-[#9ca3af]">{p.mode} · {p.detail}</div>
            </div>
            <OpsStatusTag status={p.status} />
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
    <div className="space-y-3">
      <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
        Operations Analytics
      </h1>
      <div className="grid grid-cols-2 divide-y divide-[#2e3338] rounded-[3px] border border-[#2e3338] bg-[#1d2023] md:grid-cols-4 md:divide-x md:divide-y-0" style={mono}>
        {Object.entries(counts).map(([k, v]) => (
          <div key={k} className="p-3.5">
            <OpsStatusTag status={k} />
            <div className="mt-2 text-2xl font-bold tabular-nums text-[#f3f4f6]">{v}</div>
            <div className="mt-1 text-[10px] tabular-nums text-[#9ca3af]">
              {Math.round((v / total) * 100)}% of active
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
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
          Audit Logs ({snapshot.auditLogs.length})
        </h1>
        <button
          type="button"
          onClick={refresh}
          className="rounded-[3px] border border-[#2e3338] bg-[#23272b] px-3 py-1.5 text-[11px] text-[#e5e7eb]"
          style={mono}
        >
          Refresh
        </button>
      </div>

      <div className="overflow-x-auto rounded-[3px] border border-[#2e3338] bg-[#1d2023]">
        {snapshot.auditLogs.length === 0 ? (
          <div className="p-5 text-xs text-[#9ca3af]" style={mono}>No audit events recorded yet.</div>
        ) : (
          <table className="w-full min-w-[600px] border-collapse text-left text-xs" style={mono}>
            <thead>
              <tr className="border-b border-[#2e3338] bg-[#1a1d20] text-[10px] uppercase text-[#9ca3af]">
                <th className="px-3.5 py-2">Time</th>
                <th className="px-3.5 py-2">User</th>
                <th className="px-3.5 py-2">Action</th>
                <th className="px-3.5 py-2">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2e3338]">
              {snapshot.auditLogs.map((l) => (
                <tr key={l.id} className="hover:bg-[#23272b]">
                  <td className="px-3.5 py-2 text-[11px] tabular-nums text-[#9ca3af]">
                    {new Date(l.atUtc).toLocaleTimeString()}
                  </td>
                  <td className="px-3.5 py-2 text-[#f3f4f6]">{l.userEmail}</td>
                  <td className="px-3.5 py-2 font-bold text-[#f59e0b]">{l.action}</td>
                  <td className="px-3.5 py-2 text-[#d1d5db]">{l.detail}</td>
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
    <div className="space-y-3">
      <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
        System Settings
      </h1>
      <section className="space-y-2.5 rounded-[3px] border border-[#2e3338] bg-[#1d2023] p-4 text-xs text-[#d1d5db]" style={mono}>
        <div>OPS_STORE = {snapshot.storeMode}</div>
        <div>SYNC CADENCE = 5s polling + live subscription</div>
        <div>ACCESS POLICY = Server-enforced role verification</div>
        <button
          type="button"
          onClick={refresh}
          className="rounded-[3px] border border-[#f59e0b] bg-[#23272b] px-3 py-1.5 text-xs font-bold text-[#f59e0b]"
        >
          Force Sync Now
        </button>
      </section>
    </div>
  );
}
