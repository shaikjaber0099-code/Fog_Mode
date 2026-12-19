import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFogMode } from '../context/FogModeContext';
import { useNetworkExtension } from '../context/NetworkExtensionContext';
import GeoMap, { type GeoMapMarker } from '../lib/GeoMap';

type ZoneFilter = 'All' | 'South' | 'Central' | 'North';

export function StationsPage() {
  const navigate = useNavigate();
  const { dark } = useFogMode();
  const { dataSource, controls, simOpts } = useNetworkExtension();

  const [query, setQuery] = useState('');
  const [zone, setZone] = useState<ZoneFilter>('All');
  const [visibleLimit, setVisibleLimit] = useState(24);

  const stations = useMemo(() => {
    const all = dataSource.getStations();
    const q = query.trim().toLowerCase();
    return all
      .filter((s) => (zone === 'All' ? true : s.zone === zone))
      .filter(
        (s) =>
          !q ||
          s.code.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q) ||
          s.state.toLowerCase().includes(q),
      )
      .map((st) => {
        const sched = dataSource.getPlatformSchedule(st.code, simOpts);
        const movements = sched?.allBlocks.length ?? 0;
        const avgDelay =
          movements > 0
            ? Math.round(
                (sched?.allBlocks.reduce((acc, b) => acc + b.delayMin, 0) ?? 0) / movements,
              )
            : 0;
        const fogActive =
          (controls.denseNorthernFog && st.fogSensitivity >= 0.6) ||
          (controls.heavyFogExtraMin > 0 && st.fogSensitivity >= 0.5);
        const chip: 'fog' | 'delayed' | 'on time' = fogActive
          ? 'fog'
          : avgDelay >= 15
            ? 'delayed'
            : 'on time';
        return { st, movements, avgDelay, chip, conflicts: sched?.conflicts.length ?? 0 };
      });
  }, [dataSource, query, zone, simOpts, controls.denseNorthernFog, controls.heavyFogExtraMin]);

  const markers = useMemo<GeoMapMarker[]>(
    () =>
      stations.map(({ st, chip }) => ({
        pos: [st.lat, st.lng],
        label: `${st.code} · ${st.name.replace(/ Jn$/i, '')}`,
        pulse: chip === 'fog',
        pulseColor: chip === 'fog' ? '#E8A317' : chip === 'delayed' ? '#D64045' : '#1F9D63',
      })),
    [stations],
  );

  const visibleStations = stations.slice(0, visibleLimit);

  return (
    <div className="mx-auto max-w-[1040px] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="fm-heading mb-0 text-2xl">ALL STATIONS ({stations.length})</h1>
          <p className="text-xs" style={{ color: 'var(--mute)' }}>
            South, Central &amp; North India rail network · {dataSource.registry.trains.length} simulated trains
          </p>
        </div>
        <span
          className="rounded-full px-2.5 py-1 font-mono text-[10px] font-bold"
          style={{ background: '#E8A317', color: '#1b1400' }}
        >
          SIMULATED · AVAILABILITY NOT VERIFIED
        </span>
      </div>

      {/* Filters */}
      <section className="fm-card flex flex-wrap items-center gap-2.5">
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setVisibleLimit(24);
          }}
          placeholder="Search code, station, city or state (e.g. NDLS, Kanpur, BZA)"
          className="fm-input mt-0 min-w-[220px] flex-1"
          aria-label="Search stations"
        />
        <div className="flex flex-wrap gap-1.5">
          {(['All', 'South', 'Central', 'North'] as ZoneFilter[]).map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZone(z)}
              className={`fm-btn px-3 py-1.5 text-xs ${zone === z ? 'on' : ''}`}
            >
              {z}
            </button>
          ))}
        </div>
      </section>

      {/* Network GeoMap */}
      <section className="fm-card p-2.5">
        <div className="fm-mapwrap" style={{ minHeight: 360 }}>
          <GeoMap
            theme={dark ? 'dark' : 'light'}
            base="streets"
            railway={true}
            markers={markers}
            height={360}
          />
        </div>
      </section>

      {/* Station Cards */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {visibleStations.map(({ st, movements, avgDelay, chip, conflicts }) => {
          const badgeStyle =
            chip === 'fog'
              ? { background: '#E8A317', color: '#1b1400' }
              : chip === 'delayed'
                ? { background: 'var(--crit)', color: '#fff' }
                : { background: 'var(--safe)', color: '#fff' };

          return (
            <button
              key={st.code}
              type="button"
              onClick={() => navigate(`/station/${encodeURIComponent(st.code)}`)}
              className="fm-card mb-0 text-left transition hover:opacity-90"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-xs font-bold" style={{ color: 'var(--info)' }}>
                    {st.code} · {st.zone}
                  </div>
                  <div className="text-sm font-bold" style={{ color: 'var(--ink)' }}>
                    {st.name}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--mute)' }}>
                    {st.city}{st.state ? `, ${st.state}` : ''}
                  </div>
                </div>
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                  style={badgeStyle}
                >
                  {chip}
                </span>
              </div>

              <div
                className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t pt-2 font-mono text-[11px]"
                style={{ borderColor: 'var(--line)', color: 'var(--mute)' }}
              >
                <span>{st.platforms} PF</span>
                <span>{movements} trains/day</span>
                <span>avg +{avgDelay}m</span>
                {conflicts > 0 && (
                  <span style={{ color: 'var(--crit)', fontWeight: 700 }}>{conflicts} conflict</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {stations.length > visibleLimit && (
        <div className="text-center">
          <button
            type="button"
            className="fm-btn"
            onClick={() => setVisibleLimit((v) => v + 24)}
          >
            Show more stations ({stations.length - visibleLimit} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
