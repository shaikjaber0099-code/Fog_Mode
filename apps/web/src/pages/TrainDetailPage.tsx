import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useFogMode, fmtMinutes } from '../context/FogModeContext';
import { useNetworkExtension } from '../context/NetworkExtensionContext';
import GeoMap, { type GeoMapMarker } from '../lib/GeoMap';

export function TrainDetailPage() {
  const { number = '12723' } = useParams();
  const navigate = useNavigate();
  const { dark } = useFogMode();
  const { dataSource, effectiveNowMin, simOpts } = useNetworkExtension();

  const posInfo = useMemo(
    () => dataSource.getTrainPosition(number, effectiveNowMin, simOpts),
    [dataSource, number, effectiveNowMin, simOpts],
  );

  if (!posInfo) {
    return (
      <section className="fm-card mx-auto max-w-[680px]">
        <h1 className="fm-heading">TRAIN NOT FOUND</h1>
        <p className="text-sm" style={{ color: 'var(--mute)' }}>
          No simulated train numbered <b>{number}</b> found in the merged catalog.
        </p>
        <button type="button" className="fm-btn mt-3" onClick={() => navigate('/stations')}>
          Browse stations
        </button>
      </section>
    );
  }

  const { train, stops, progress, currentPos, currentStop, nextStop, currentDelayMin } = posInfo;
  const routeCoords = stops.map((s) => [s.lat, s.lng] as [number, number]);
  const markers: GeoMapMarker[] = stops.map((s) => ({
    pos: [s.lat, s.lng],
    label: `${s.stationCode} (+${s.delayMin}m)`,
    pulse: s.stationCode === currentStop.stationCode,
    pulseColor: train.color,
  }));

  const maxDelay = Math.max(15, ...stops.map((s) => s.delayMin));
  const chartW = 540;
  const chartH = 90;
  const polylinePts = stops
    .map((s, i) => {
      const x = stops.length > 1 ? (i / (stops.length - 1)) * chartW : chartW / 2;
      const y = chartH - 12 - (s.delayMin / maxDelay) * (chartH - 24);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="mx-auto max-w-[1000px] space-y-3">
      {/* Header */}
      <section className="fm-board">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2 text-[10px] font-semibold tracking-[0.12em]">
              <span style={{ color: '#F4EBD0' }}>{train.type.toUpperCase()} · {train.direction.toUpperCase()}</span>
              <span className="rounded bg-[#E8A317] px-1.5 py-0.5 text-[9px] font-bold text-[#1b1400]">
                SIMULATED · AVAILABILITY NOT VERIFIED
              </span>
            </div>
            <h1 className="m-0 text-2xl font-bold text-white" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
              {train.number} · {train.name}
            </h1>
            <div className="mt-0.5 font-mono text-xs opacity-75">
              {train.fromCode} → {train.toCode} · {train.totalDistanceKm} km · {train.classes.join(' / ')}
            </div>
          </div>
          <div className="text-right font-mono text-xs">
            <div className="opacity-70">Current delay</div>
            <div className="text-xl font-bold" style={{ color: currentDelayMin >= 25 ? '#FF9094' : '#7BF0B0' }}>
              +{currentDelayMin}m
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-3">
          <div className="mb-1 flex justify-between font-mono text-[10px] opacity-75">
            <span>Near {currentStop.stationCode}</span>
            <span>{Math.round(progress * 100)}% complete</span>
            <span>Next {nextStop.stationCode}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.round(progress * 100)}%`, background: train.color }}
            />
          </div>
        </div>
      </section>

      {/* Live GeoMap position */}
      <section className="fm-card p-2.5">
        <div className="fm-mapwrap" style={{ minHeight: 340 }}>
          <GeoMap
            theme={dark ? 'dark' : 'light'}
            base="streets"
            railway={true}
            route={routeCoords}
            markers={markers}
            trainPos={currentPos}
            routeColor={train.color}
            height={340}
          />
        </div>
      </section>

      {/* Delay graph along route */}
      <section className="fm-card overflow-x-auto">
        <h2 className="fm-heading">DELAY PROFILE ALONG ROUTE (MINUTES)</h2>
        <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full min-w-[360px] overflow-visible">
          <line x1="0" y1={chartH - 12} x2={chartW} y2={chartH - 12} stroke="var(--line)" strokeWidth="1" />
          <polyline
            fill="none"
            stroke={train.color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePts}
          />
          {stops.map((s, i) => {
            const x = stops.length > 1 ? (i / (stops.length - 1)) * chartW : chartW / 2;
            const y = chartH - 12 - (s.delayMin / maxDelay) * (chartH - 24);
            return (
              <g key={`${s.stationCode}-${i}`}>
                <circle cx={x} cy={y} r="3.5" fill={s.fogExtra > 0 ? '#E8A317' : train.color} />
                <text x={x} y={chartH} fontSize="8" textAnchor="middle" fill="var(--mute)">
                  {s.stationCode}
                </text>
              </g>
            );
          })}
        </svg>
      </section>

      {/* Stop-by-stop timeline */}
      <section className="fm-card overflow-x-auto">
        <h2 className="fm-heading">STOP-BY-STOP TIMELINE (DAYS: {train.daysOfRun.join(', ')})</h2>
        <table className="w-full min-w-[540px] border-collapse font-mono text-xs">
          <thead>
            <tr className="border-b text-left text-[10px] uppercase" style={{ borderColor: 'var(--line)', color: 'var(--mute)' }}>
              <th className="py-2 pr-2">Station</th>
              <th className="py-2 pr-2">Dist</th>
              <th className="py-2 pr-2">Sched Arr/Dep</th>
              <th className="py-2 pr-2">Exp Arr/Dep</th>
              <th className="py-2 pr-2">Halt</th>
              <th className="py-2">Delay</th>
            </tr>
          </thead>
          <tbody>
            {stops.map((s, idx) => (
              <tr
                key={`${s.stationCode}-${idx}`}
                onClick={() => navigate(`/station/${encodeURIComponent(s.stationCode)}`)}
                className="cursor-pointer border-b hover:opacity-80"
                style={{ borderColor: 'var(--line)' }}
              >
                <td className="py-2 pr-2">
                  <b>{s.stationCode}</b> <span style={{ color: 'var(--mute)' }}>{s.stationName}</span>
                </td>
                <td className="py-2 pr-2">{s.distanceKm} km</td>
                <td className="py-2 pr-2">
                  {s.isOrigin ? '--:--' : fmtMinutes(s.arrivalMin)} / {s.isTerminating ? '--:--' : fmtMinutes(s.departureMin)}
                </td>
                <td className="py-2 pr-2 font-bold">
                  {s.cancelled ? 'CXL' : `${s.isOrigin ? '--:--' : fmtMinutes(s.expectedArrMin)} / ${s.isTerminating ? '--:--' : fmtMinutes(s.expectedDepMin)}`}
                </td>
                <td className="py-2 pr-2">{s.haltMin}m</td>
                <td className="py-2" style={{ color: s.delayMin >= 25 ? 'var(--crit)' : s.delayMin >= 8 ? 'var(--risk)' : 'var(--safe)' }}>
                  +{s.delayMin}m{s.fogExtra > 0 ? ` (fog +${s.fogExtra}m)` : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
