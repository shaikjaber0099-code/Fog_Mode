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
    <div className="space-y-4">
      <div>
        <h1 className="m-0 text-2xl font-bold text-white" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
          ALTERNATIVE SERVICES
        </h1>
        <p className="text-xs text-slate-400">
          Reuses Backup Seat Finder provider, ranker, and ClassChip components ({journey.interchangeCode} → {journey.trainB.toCode})
        </p>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-white/10 bg-[#0E1B2C] p-6 font-mono text-xs text-slate-400">
          Checking seats…
        </div>
      ) : (
        <div className="space-y-3">
          {ranked.map((r) => (
            <div key={r.availability.trainNo} className="rounded-2xl border border-white/10 bg-[#0E1B2C] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono text-sm font-bold text-white">
                  {r.availability.trainNo} · {r.availability.name}
                  {r.isBestBackup && (
                    <span className="ml-2 rounded-full bg-[#1F9D63] px-2 py-0.5 text-[10px]">
                      Best backup
                    </span>
                  )}
                </div>
                <div className="font-mono text-xs text-slate-300">
                  {r.availability.dep} → {r.availability.arr} (+{r.availability.delayVsPlanMin}m vs plan)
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
    <div className="space-y-4">
      <div>
        <h1 className="m-0 text-2xl font-bold text-white" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
          SIMULATION CENTRE
        </h1>
        <p className="text-xs text-slate-400">
          Controls call the existing FogModeContext simulator directly (never reimplemented)
        </p>
      </div>

      <section className="rounded-2xl border border-white/10 bg-[#0E1B2C] p-4">
        <div className="mb-3 font-mono text-xs text-slate-300">
          Active: <b>{journey.trainA.trainNo} → {journey.interchangeCode} → {journey.trainB.trainNo}</b> · Status:{' '}
          <b>{snap.evaluation.status}</b> · Delay: <b>+{Math.round(snap.evaluation.delayMinutes ?? 0)}m</b>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['creep', 'recover', 'stale', 'ontime'] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => selectScenario(sc)}
              className="rounded-xl border px-3 py-2 text-xs font-semibold text-white"
              style={{
                borderColor: scenario === sc ? '#E8A317' : 'rgba(255,255,255,0.2)',
                background: scenario === sc ? 'rgba(232,163,23,0.2)' : 'rgba(255,255,255,0.05)',
              }}
            >
              Scenario: {sc}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={addDelay} className="rounded-xl bg-[#D64045] px-3 py-2 text-xs font-bold text-white">
            Delay Train A (+10 min)
          </button>
          <button type="button" onClick={togglePlatformKnown} className="rounded-xl border border-white/25 px-3 py-2 text-xs font-semibold text-white">
            Platform known: {platformKnown ? 'ON' : 'OFF'}
          </button>
          <button type="button" onClick={cycleSpeed} className="rounded-xl border border-white/25 px-3 py-2 text-xs font-semibold text-white">
            Speed: {speed}×
          </button>
          <button type="button" onClick={restart} className="rounded-xl border border-white/25 px-3 py-2 text-xs font-semibold text-white">
            Restart simulation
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
        pulseColor: avgDelay >= 25 ? '#D64045' : st.fogSensitivity >= 0.75 ? '#E8A317' : '#34D399',
      };
    });
  }, [dataSource, simOpts, snapshot.trains]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="m-0 text-2xl font-bold text-white" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
          DISRUPTION HEATMAP
        </h1>
        <p className="text-xs text-slate-400">
          Delay &amp; winter-fog intensity across all {markers.length} stations
        </p>
      </div>
      <section className="rounded-2xl border border-white/10 bg-[#0E1B2C] p-2.5">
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
    <div className="space-y-4">
      <div>
        <h1 className="m-0 text-2xl font-bold text-white" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
          STATIONS &amp; TRANSFERS ({stations.length})
        </h1>
        <p className="text-xs text-slate-400">
          Platform counts, transfer windows, and fog sensitivity across South, Central &amp; North India
        </p>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {stations.map((s) => (
          <button
            key={s.code}
            type="button"
            onClick={() => navigate(`/station/${encodeURIComponent(s.code)}`)}
            className="rounded-2xl border border-white/10 bg-[#0E1B2C] p-3.5 text-left transition hover:border-white/25"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#60A5FA]">{s.code} · {s.zone}</span>
              <span className="font-mono text-[10px] text-slate-400">{s.platforms} PF</span>
            </div>
            <div className="mt-0.5 text-sm font-bold text-white">{s.name}</div>
            <div className="mt-1 font-mono text-[11px] text-slate-400">
              Walk PF 1→{Math.min(10, s.platforms)}: ~{s.walkingMatrix?.['1']?.[String(Math.min(10, s.platforms))] ?? 12}m · Fog {Math.round(s.fogSensitivity * 100)}%
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
