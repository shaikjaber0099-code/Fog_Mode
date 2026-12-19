import { useLocation } from 'react-router-dom';
import { useFogMode } from '../context/FogModeContext';
import { useNetworkExtension } from '../context/NetworkExtensionContext';

/**
 * Additive station-background layer rendered ONLY for non-hero stations/trips.
 * Leaves the Hero demo's photo background completely untouched.
 * Shows several trains at their real platform numbers, a slow passenger on the
 * outer track, a freight train in the distance, and fog density scaled by
 * the station's fogSensitivity.
 */
export function NonHeroStationOverlay() {
  const location = useLocation();
  const { journey, settings } = useFogMode();
  const { dataSource, controls, effectiveNowMin, isHeroJourney, simOpts } = useNetworkExtension();

  if (settings.sceneLevel === 'off') return null;

  const stationMatch = location.pathname.match(/^\/station\/([^/]+)/);
  const routeStationCode = stationMatch ? decodeURIComponent(stationMatch[1]).toUpperCase() : null;

  // Strictly untouched on Hero demo when not inspecting a specific station page
  if (!routeStationCode && isHeroJourney) return null;

  const activeCode = routeStationCode ?? journey.interchangeCode;
  const station = dataSource.getStation(activeCode);
  if (!station) return null;

  const trainsHere = dataSource.getTrainsAt(activeCode, effectiveNowMin, simOpts).slice(0, 4);
  const fogBase = station.fogSensitivity;
  const fogBoost =
    (controls.denseNorthernFog && fogBase >= 0.6 ? 0.25 : 0) +
    Math.min(0.25, controls.heavyFogExtraMin / 160);
  const fogOpacity = Math.min(0.68, fogBase * 0.45 + fogBoost);

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 1,
        overflow: 'hidden',
      }}
    >
      {/* Distant freight silhouette */}
      <svg
        viewBox="0 0 1200 220"
        preserveAspectRatio="xMidYMax slice"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: '32vh', opacity: 0.28 }}
      >
        {/* Distant freight track */}
        <line x1="0" y1="68" x2="1200" y2="68" stroke="#1E293B" strokeWidth="2" />
        <g transform="translate(80, 44)">
          <rect x="0" y="6" width="54" height="18" rx="3" fill="#334155" />
          {[62, 118, 174, 230, 286, 342].map((x) => (
            <rect key={x} x={x} y="9" width="50" height="15" rx="2" fill="#475569" />
          ))}
          <text x="8" y="3" fontSize="9" fill="#0F172A" fontFamily="monospace">FREIGHT (SIMULATED)</text>
        </g>

        {/* Outer track slow passenger */}
        <line x1="0" y1="114" x2="1200" y2="114" stroke="#1E293B" strokeWidth="2.5" />
        <g transform="translate(520, 88)">
          <rect x="0" y="4" width="60" height="22" rx="4" fill="#475569" />
          <rect x="66" y="4" width="76" height="22" rx="3" fill="#64748B" />
          <rect x="148" y="4" width="76" height="22" rx="3" fill="#64748B" />
          <rect x="230" y="4" width="76" height="22" rx="3" fill="#64748B" />
          <text x="8" y="1" fontSize="9" fill="#0F172A" fontFamily="monospace">OUTER TRACK · PASSENGER</text>
        </g>

        {/* Occupied platform trains with real platform numbers on signs */}
        {station.platformList.slice(0, 4).map((pf, idx) => {
          const t = trainsHere[idx];
          const x = 60 + idx * 285;
          return (
            <g key={pf} transform={`translate(${x}, 148)`}>
              <rect x="0" y="0" width="240" height="14" rx="2" fill="#0E1B2C" />
              <rect x="8" y="-18" width="58" height="16" rx="3" fill="#E8A317" />
              <text x="37" y="-7" fontSize="10" fontWeight="700" textAnchor="middle" fill="#1b1400" fontFamily="monospace">
                PF {pf}
              </text>
              {t ? (
                <g>
                  <rect x="0" y="16" width="220" height="24" rx="4" fill={t.color} />
                  <text x="10" y="32" fontSize="11" fontWeight="700" fill="#fff" fontFamily="monospace">
                    {t.trainNo} · {t.trainName.slice(0, 14)}
                  </text>
                </g>
              ) : (
                <text x="80" y="-7" fontSize="9" fill="#334155" fontFamily="monospace">
                  {activeCode} (SIM)
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Station fog-sensitivity haze */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(circle at 50% 60%, rgba(226, 232, 240, ${fogOpacity}), rgba(203, 213, 225, ${fogOpacity * 0.85}))`,
          transition: 'opacity 400ms ease',
        }}
      />
    </div>
  );
}
