import { useMemo, useState } from 'react';
import { CloudFog, Crosshair, Layers } from 'lucide-react';
import {
  getRoutePolyline,
  interpolateAlongPolyline,
  STATION_BY_CODE,
  type Journey,
  type RiskEvaluation,
} from '@fog-mode/shared';
import GeoMap, { type GeoMapMarker } from '../lib/GeoMap';
import { getCustomStationCoords } from '../features/custom-journey';

interface LiveRouteMapProps {
  journey: Journey;
  evaluation: RiskEvaluation;
  dark: boolean;
  height?: number | string;
}

const RISK_COLORS: Record<RiskEvaluation['status'], string> = {
  CRITICAL: '#d93025',
  AT_RISK: '#E8A317',
  SAFE: '#1F9D63',
  INSUFFICIENT_DATA: '#7A8499',
};

/**
 * Wraps the reusable GeoMap component with:
 * - Risk-colored route + pulse ring on the Vijayawada interchange marker
 * - Existing icon buttons: Recentre, Layers popover (Streets/Satellite + Railway toggle), Fog toggle
 * - Drifting uncertainty fog overlay (pointer-events: none)
 */
export function LiveRouteMap({ journey, evaluation, dark, height = 420 }: LiveRouteMapProps) {
  const [mapBase, setMapBase] = useState<'streets' | 'satellite'>('streets');
  const [showRailway, setShowRailway] = useState(true);
  const [showFog, setShowFog] = useState(true);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [recenterTick, setRecenterTick] = useState(0);

  const rawA = useMemo(
    () => getRoutePolyline(journey.trainA.fromCode, journey.trainA.toCode),
    [journey.trainA.fromCode, journey.trainA.toCode],
  );
  const legA = useMemo(() => rawA.map((p) => [p.lat, p.lng] as [number, number]), [rawA]);
  const legB = useMemo(
    () =>
      getRoutePolyline(journey.trainB.fromCode, journey.trainB.toCode).map(
        (p) => [p.lat, p.lng] as [number, number],
      ),
    [journey.trainB.fromCode, journey.trainB.toCode],
  );

  const ratio = Math.min(1, Math.max(0.02, evaluation.progressRatio));
  const trainPos = useMemo<[number, number] | null>(() => {
    if (evaluation.status === 'INSUFFICIENT_DATA' && evaluation.dataQuality === 'OUTAGE') {
      return null;
    }
    if (evaluation.currentPosition) {
      return [evaluation.currentPosition.lat, evaluation.currentPosition.lng];
    }
    const q = interpolateAlongPolyline(rawA, ratio);
    return [q.lat, q.lng];
  }, [evaluation, rawA, ratio]);

  const riskColor = RISK_COLORS[evaluation.status];

  const markers = useMemo<GeoMapMarker[]>(() => {
    const fromSt = STATION_BY_CODE[journey.trainA.fromCode] ?? getCustomStationCoords(journey.trainA.fromCode);
    const midSt = STATION_BY_CODE[journey.interchangeCode] ?? getCustomStationCoords(journey.interchangeCode);
    const toSt = STATION_BY_CODE[journey.trainB.toCode] ?? getCustomStationCoords(journey.trainB.toCode);
    const list: GeoMapMarker[] = [];

    if (fromSt) {
      list.push({
        pos: [fromSt.coords.lat, fromSt.coords.lng],
        label: fromSt.name.replace(' Jn', ''),
      });
    }
    if (midSt) {
      list.push({
        pos: [midSt.coords.lat, midSt.coords.lng],
        label: `${midSt.name.replace(' Jn', '')} (${Math.round(evaluation.transfer.minMinutes)}-${Math.round(evaluation.transfer.maxMinutes)}m)`,
        pulse: true,
        pulseColor: riskColor,
      });
    }
    if (toSt) {
      list.push({
        pos: [toSt.coords.lat, toSt.coords.lng],
        label: toSt.name,
      });
    }
    return list;
  }, [journey, evaluation.transfer.minMinutes, evaluation.transfer.maxMinutes, riskColor]);

  return (
    <div className="fm-mapwrap" style={{ minHeight: 420 }}>
      <GeoMap
        theme={dark ? 'dark' : 'light'}
        base={mapBase}
        railway={showRailway}
        route={legA}
        upcomingRoute={legB}
        markers={markers}
        trainPos={trainPos}
        routeColor={riskColor}
        height={height}
        recenterTick={recenterTick}
      />

      {/* Drifting uncertainty fog overlay (pointer-events: none) */}
      {showFog && <div className="fm-mapfog" aria-hidden="true" />}

      {/* Existing corner controls + layers popover */}
      <div className="absolute right-2.5 top-2.5 z-[450] flex gap-1.5">
        <button
          type="button"
          onClick={() => setRecenterTick((v) => v + 1)}
          title="Recentre on train"
          aria-label="Recentre on train"
          className="grid h-8 w-8 place-items-center rounded-lg border shadow"
          style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        >
          <Crosshair className="h-3.5 w-3.5" />
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setPopoverOpen((v) => !v)}
            title="Map layers"
            aria-label="Map layers"
            aria-expanded={popoverOpen}
            className="grid h-8 w-8 place-items-center rounded-lg border shadow"
            style={{
              background: popoverOpen ? 'var(--info)' : 'var(--card)',
              borderColor: popoverOpen ? 'var(--info)' : 'var(--line)',
              color: popoverOpen ? '#fff' : 'var(--ink)',
            }}
          >
            <Layers className="h-3.5 w-3.5" />
          </button>

          {popoverOpen && (
            <div className="fm-layers-popover" role="menu" aria-label="Map layer options">
              <div
                className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--mute)' }}
              >
                Base Map
              </div>
              <div className="mb-2.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setMapBase('streets')}
                  className={`fm-btn flex-1 px-2 py-1 text-[12px] ${mapBase === 'streets' ? 'on' : ''}`}
                >
                  Streets
                </button>
                <button
                  type="button"
                  onClick={() => setMapBase('satellite')}
                  className={`fm-btn flex-1 px-2 py-1 text-[12px] ${mapBase === 'satellite' ? 'on' : ''}`}
                >
                  Satellite
                </button>
              </div>
              <label
                className="flex cursor-pointer items-center justify-between gap-2 text-[12px] font-medium"
                style={{ color: 'var(--ink)' }}
              >
                <span>Railway overlay</span>
                <input
                  type="checkbox"
                  checked={showRailway}
                  onChange={(e) => setShowRailway(e.target.checked)}
                  className="h-4 w-4 accent-[#2F6FDE]"
                />
              </label>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowFog((v) => !v)}
          title="Toggle fog overlay"
          aria-label="Toggle fog overlay"
          className="grid h-8 w-8 place-items-center rounded-lg border shadow"
          style={{
            background: showFog ? 'var(--ink)' : 'var(--card)',
            borderColor: showFog ? 'var(--ink)' : 'var(--line)',
            color: showFog ? 'var(--bg)' : 'var(--ink)',
          }}
        >
          <CloudFog className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
