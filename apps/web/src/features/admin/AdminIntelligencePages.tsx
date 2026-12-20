import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getIstDateString } from '@fog-mode/shared';
import { useFogMode } from '../../context/FogModeContext';
import { useNetworkExtension } from '../../context/NetworkExtensionContext';
import GeoMap, { type GeoMapMarker } from '../../lib/GeoMap';
import {
  ClassChip,
  getAvailability,
  getCandidateMockTrains,
  rankBackupTrains,
  SimulateMissedButton,
  type RankedBackupTrain,
} from '../backup-seat-finder';
import { useAdminOps } from './AdminContext';
import { OpsStatusTag } from './OpsStatusTag';

const mono = { fontFamily: "'IBM Plex Mono', monospace" };
const heading = { fontFamily: "'Barlow Condensed', sans-serif" };

export function AdminAlternativesPage() {
  const { journey } = useFogMode();
  const [ranked, setRanked] = useState<RankedBackupTrain[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const date = getIstDateString(journey.trainB.scheduledDepartureUtc);
    Promise.all(
      getCandidateMockTrains(date).map((no) =>
        getAvailability(no, date, journey.interchangeCode, journey.trainB.toCode),
      ),
    ).then((items) => {
      if (!active) return;
      const valid = items.filter((x): x is NonNullable<typeof x> => Boolean(x));
      setRanked(rankBackupTrains(valid, '3A', 1));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [journey]);

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
          Alternative Services
        </h1>
        <p className="text-[11px] text-[#9ca3af]" style={mono}>
          {journey.interchangeCode} → {journey.trainB.toCode} · BACKUP SEAT FINDER FEED
        </p>
      </div>

      {loading ? (
        <div className="rounded-[3px] border border-[#2e3338] bg-[#1d2023] p-5 text-xs text-[#9ca3af]" style={mono}>
          Checking seats…
        </div>
      ) : (
        <div className="divide-y divide-[#2e3338] rounded-[3px] border border-[#2e3338] bg-[#1d2023]">
          {ranked.map((r) => (
            <div key={r.availability.trainNo} className="p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2" style={mono}>
                <div className="flex items-center gap-2 text-xs font-bold text-[#f3f4f6]">
                  <span>{r.availability.trainNo} · {r.availability.name}</span>
                  {r.isBestBackup && <OpsStatusTag status="SAFE" />}
                </div>
                <div className="text-[11px] tabular-nums text-[#9ca3af]">
                  {r.availability.dep} → {r.availability.arr} (+{r.availability.delayVsPlanMin}m)
                </div>
              </div>
              <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
                {r.rankedClasses.map((opt, idx) => (
                  <ClassChip key={opt.cls} option={opt} index={idx} onSelect={() => {}} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminSimulationCentrePage() {
  const {
    journey,
    snap,
    scenario,
    speed,
    platformKnown,
    selectScenario,
    addDelay,
    restart,
    togglePlatformKnown,
    cycleSpeed,
  } = useFogMode();

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
          Simulation Centre
        </h1>
        <p className="text-[11px] text-[#9ca3af]" style={mono}>
          EXISTING SIMULATOR CONTROLS · {journey.trainA.trainNo} → {journey.interchangeCode} → {journey.trainB.trainNo}
        </p>
      </div>

      <section className="rounded-[3px] border border-[#2e3338] bg-[#1d2023] p-4" style={mono}>
        <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-[#d1d5db] tabular-nums">
          <OpsStatusTag status={snap.evaluation.status} />
          <span>DELAY: +{Math.round(snap.evaluation.delayMinutes ?? 0)}M</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['creep', 'recover', 'stale', 'ontime'] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => selectScenario(sc)}
              className="rounded-[3px] border px-3 py-1.5 text-xs font-semibold text-[#f3f4f6]"
              style={{
                borderColor: scenario === sc ? '#f59e0b' : '#2e3338',
                background: scenario === sc ? '#23272b' : '#16181a',
              }}
            >
              {sc}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={addDelay} className="rounded-[3px] bg-[#ef4444] px-3 py-1.5 text-xs font-bold text-white">
            Delay +10 min
          </button>
          <button type="button" onClick={togglePlatformKnown} className="rounded-[3px] border border-[#2e3338] bg-[#23272b] px-3 py-1.5 text-xs text-[#e5e7eb]">
            Platform known: {platformKnown ? 'ON' : 'OFF'}
          </button>
          <button type="button" onClick={cycleSpeed} className="rounded-[3px] border border-[#2e3338] bg-[#23272b] px-3 py-1.5 text-xs text-[#e5e7eb]">
            Speed: {speed}×
          </button>
          <button type="button" onClick={restart} className="rounded-[3px] border border-[#2e3338] bg-[#23272b] px-3 py-1.5 text-xs text-[#e5e7eb]">
            Restart
          </button>
        </div>

        <SimulateMissedButton />
      </section>
    </div>
  );
}

export function AdminHeatmapPage() {
  const { dataSource, simOpts } = useNetworkExtension();
  const { snapshot } = useAdminOps();

  const markers = useMemo<GeoMapMarker[]>(() => {
    return dataSource.getStations().map((st) => {
      const sched = dataSource.getPlatformSchedule(st.code, simOpts);
      const avgDelay =
        sched && sched.allBlocks.length > 0
          ? Math.round(sched.allBlocks.reduce((a, b) => a + b.delayMin, 0) / sched.allBlocks.length)
          : 0;
      const hot = avgDelay >= 20 || st.fogSensitivity >= 0.75;
      return {
        pos: [st.lat, st.lng],
        label: `${st.code} · avg +${avgDelay}m (fog ${Math.round(st.fogSensitivity * 100)}%)`,
        pulse: hot,
        pulseColor: avgDelay >= 25 ? '#ef4444' : st.fogSensitivity >= 0.75 ? '#f59e0b' : '#22c55e',
      };
    });
  }, [dataSource, simOpts, snapshot.trains]);

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
          Disruption Heatmap
        </h1>
        <p className="text-[11px] text-[#9ca3af]" style={mono}>
          DELAY &amp; FOG INTENSITY ACROSS {markers.length} STATIONS
        </p>
      </div>
      <section className="rounded-[3px] border border-[#2e3338] bg-[#1d2023] p-2">
        <div className="fm-mapwrap" style={{ minHeight: 420 }}>
          <GeoMap theme="dark" base="streets" railway={true} markers={markers} height={420} />
        </div>
      </section>
    </div>
  );
}

export function AdminStationsPage() {
  const navigate = useNavigate();
  const { dataSource } = useNetworkExtension();
  const stations = dataSource.getStations();

  return (
    <div className="space-y-3">
      <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
        Stations &amp; Transfers ({stations.length})
      </h1>

      <div className="overflow-x-auto rounded-[3px] border border-[#2e3338] bg-[#1d2023]">
        <table className="w-full min-w-[540px] border-collapse text-left text-xs" style={mono}>
          <thead>
            <tr className="border-b border-[#2e3338] bg-[#1a1d20] text-[10px] uppercase text-[#9ca3af]">
              <th className="px-3.5 py-2">Code</th>
              <th className="px-3.5 py-2">Station</th>
              <th className="px-3.5 py-2">Zone</th>
              <th className="px-3.5 py-2">PF</th>
              <th className="px-3.5 py-2">Walk 1→10</th>
              <th className="px-3.5 py-2">Fog</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2e3338]">
            {stations.map((s) => (
              <tr
                key={s.code}
                onClick={() => navigate(`/station/${encodeURIComponent(s.code)}`)}
                className="cursor-pointer hover:bg-[#23272b]"
              >
                <td className="px-3.5 py-2 font-bold text-[#f59e0b]">{s.code}</td>
                <td className="px-3.5 py-2 text-[#f3f4f6]">{s.name}</td>
                <td className="px-3.5 py-2 text-[#9ca3af]">{s.zone}</td>
                <td className="px-3.5 py-2 tabular-nums text-[#d1d5db]">{s.platforms}</td>
                <td className="px-3.5 py-2 tabular-nums text-[#d1d5db]">
                  {s.walkingMatrix?.['1']?.[String(Math.min(10, s.platforms))] ?? 12}m
                </td>
                <td className="px-3.5 py-2 tabular-nums text-[#9ca3af]">{Math.round(s.fogSensitivity * 100)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
