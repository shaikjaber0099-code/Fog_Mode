import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNetworkExtension } from '../../context/NetworkExtensionContext';
import { useAdminOps } from './AdminContext';
import { OpsStatusTag } from './OpsStatusTag';

const TRUNK_STATIONS = ['SC', 'BPQ', 'NGP', 'BPL', 'JHS', 'AGC', 'NDLS'];

export function AdminOverviewPage() {
  const navigate = useNavigate();
  const { dataSource, effectiveNowMin, simOpts } = useNetworkExtension();
  const { snapshot, loading, error, refresh } = useAdminOps();

  const mono = { fontFamily: "'IBM Plex Mono', monospace" };
  const heading = { fontFamily: "'Barlow Condensed', sans-serif" };

  const activeJourneys = snapshot.journeys.length;
  const trainsRunning = dataSource.registry.trains.length + snapshot.trains.length;
  const atRiskCount = snapshot.journeys.filter(
    (j) => j.evaluation.status === 'AT_RISK' || j.evaluation.status === 'CRITICAL',
  ).length;
  const criticalAlerts = snapshot.alerts.filter(
    (a) => a.status === 'open' && a.badge === 'CRITICAL',
  ).length;

  // Moving train markers on the trunk track-diagram strip using existing simulated data
  const trackTrains = useMemo(() => {
    const trunkIds = ['12723', '12721', '12437', '12615', '12728'];
    return trunkIds
      .map((no) => dataSource.getTrainPosition(no, effectiveNowMin, simOpts))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map((p) => ({
        trainNo: p.train.number,
        pct: Math.round(p.progress * 100),
        delay: p.currentDelayMin,
        station: p.currentStop.stationCode,
      }));
  }, [dataSource, effectiveNowMin, simOpts]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
            Operations Overview
          </h1>
          <p className="text-[11px] text-[#9ca3af]" style={mono}>
            LIVE 5S-SYNCED CONNECTION &amp; CORRIDOR TELEMETRY
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="rounded-[3px] border border-[#2e3338] bg-[#23272b] px-3 py-1.5 text-[11px] text-[#e5e7eb] hover:border-[#4b5563]"
          style={mono}
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-[3px] border border-[#ef4444] bg-[#23272b] p-3 text-xs text-[#fca5a5]" style={mono}>
          {error}
        </div>
      )}

      {/* Compact status bar replacing KPI cards */}
      <section
        className="grid grid-cols-2 divide-y divide-[#2e3338] rounded-[3px] border border-[#2e3338] bg-[#1d2023] md:grid-cols-4 md:divide-x md:divide-y-0"
        style={mono}
      >
        <button type="button" onClick={() => navigate('/admin/journeys')} className="p-3.5 text-left hover:bg-[#23272b]">
          <div className="text-[10px] uppercase tracking-wider text-[#9ca3af]">Active Journeys</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#f3f4f6]">{loading ? '--' : activeJourneys}</div>
        </button>
        <button type="button" onClick={() => navigate('/admin/trains')} className="p-3.5 text-left hover:bg-[#23272b]">
          <div className="text-[10px] uppercase tracking-wider text-[#9ca3af]">Trains Running</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#22c55e]">{loading ? '--' : trainsRunning}</div>
        </button>
        <button type="button" onClick={() => navigate('/admin/risks')} className="p-3.5 text-left hover:bg-[#23272b]">
          <div className="text-[10px] uppercase tracking-wider text-[#9ca3af]">At Risk</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#f59e0b]">{loading ? '--' : atRiskCount}</div>
        </button>
        <button type="button" onClick={() => navigate('/admin/alerts')} className="p-3.5 text-left hover:bg-[#23272b]">
          <div className="text-[10px] uppercase tracking-wider text-[#9ca3af]">Critical Alerts</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#ef4444]">{loading ? '--' : criticalAlerts}</div>
        </button>
      </section>

      {/* Track-diagram strip */}
      <section className="rounded-[3px] border border-[#2e3338] bg-[#1d2023] p-4" style={mono}>
        <div className="mb-3 flex items-center justify-between text-[10px] uppercase tracking-wider text-[#9ca3af]">
          <span>TRUNK LINE DIAGRAM (SC — NDLS)</span>
          <span>MOVING SIMULATED MARKERS</span>
        </div>

        <div className="relative py-6">
          <div className="h-[2px] w-full bg-[#374151]" />

          {/* Station dots */}
          <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-between">
            {TRUNK_STATIONS.map((code) => (
              <div key={code} className="flex flex-col items-center">
                <span className="h-2.5 w-2.5 rounded-full border border-[#9ca3af] bg-[#16181a]" />
                <span className="mt-2 text-[10px] font-semibold text-[#9ca3af]">{code}</span>
              </div>
            ))}
          </div>

          {/* Moving train markers */}
          {trackTrains.map((t, i) => (
            <button
              key={t.trainNo}
              type="button"
              onClick={() => navigate('/admin/trains')}
              title={`${t.trainNo} near ${t.station} (+${t.delay}m)`}
              className="absolute top-0 -translate-x-1/2 rounded-[2px] border border-[#2e3338] bg-[#23272b] px-1.5 py-0.5 text-[9px] font-bold tabular-nums text-[#f3f4f6]"
              style={{
                left: `${Math.max(5, Math.min(95, t.pct))}%`,
                top: i % 2 === 0 ? 0 : 28,
                borderLeft: `3px solid ${t.delay >= 30 ? '#ef4444' : t.delay >= 12 ? '#f59e0b' : '#22c55e'}`,
              }}
            >
              {t.trainNo} +{t.delay}m
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Dense Passenger Journeys Table */}
        <section className="rounded-[3px] border border-[#2e3338] bg-[#1d2023]">
          <div className="flex items-center justify-between border-b border-[#2e3338] px-3.5 py-2.5" style={mono}>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#d1d5db]">
              Passenger Journeys
            </span>
            <button type="button" onClick={() => navigate('/admin/journeys')} className="text-[11px] text-[#9ca3af] hover:text-white">
              All →
            </button>
          </div>
          {snapshot.journeys.length === 0 ? (
            <div className="p-4 text-xs text-[#9ca3af]">No passenger journeys registered yet.</div>
          ) : (
            <table className="w-full border-collapse text-left text-xs" style={mono}>
              <tbody>
                {snapshot.journeys.slice(0, 6).map((j) => (
                  <tr
                    key={j.id}
                    onClick={() => navigate('/admin/journeys')}
                    className="cursor-pointer border-b border-[#2e3338] last:border-b-0 hover:bg-[#23272b]"
                  >
                    <td className="px-3.5 py-2 text-[#f3f4f6]">{j.userName}</td>
                    <td className="px-3.5 py-2 tabular-nums text-[#9ca3af]">
                      {j.journey.trainA.trainNo} → {j.journey.interchangeCode} → {j.journey.trainB.trainNo}
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      <OpsStatusTag status={j.evaluation.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Live Activity Feed */}
        <section className="rounded-[3px] border border-[#2e3338] bg-[#1d2023]" style={mono}>
          <div className="border-b border-[#2e3338] px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#d1d5db]">
            Activity Log
          </div>
          {snapshot.auditLogs.length === 0 && snapshot.alerts.length === 0 ? (
            <div className="p-4 text-xs text-[#9ca3af]">No activity recorded yet.</div>
          ) : (
            <div className="divide-y divide-[#2e3338] text-[11px]">
              {snapshot.alerts.slice(0, 4).map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 px-3.5 py-2">
                  <span className="truncate text-[#e5e7eb]">{a.title}</span>
                  <OpsStatusTag status={a.badge} />
                </div>
              ))}
              {snapshot.auditLogs.slice(0, 4).map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-2 px-3.5 py-2">
                  <span className="truncate text-[#9ca3af]">{l.action}: {l.detail}</span>
                  <span className="shrink-0 tabular-nums text-[#6b7280]">{new Date(l.atUtc).toLocaleTimeString()}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
