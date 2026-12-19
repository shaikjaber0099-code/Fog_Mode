import {
  formatSignedMinutes,
  STATION_BY_CODE,
  type AlternativeTrain,
  type Journey,
  type RiskEvaluation,
} from '@fog-mode/shared';
import type { LiveTrainData } from '../api/client';
import { BufferMeter } from '../components/BufferMeter';
import { ConfidenceRing } from '../components/ConfidenceRing';
import { LiveRouteMap } from '../components/LiveRouteMap';
import { SplitFlapText } from '../components/SplitFlapText';
import { StatusBadge } from '../components/StatusBadge';
import type { LiveFetchStatus } from '../context/FogModeContext';

export type HeroScenario = 'creep' | 'recover' | 'stale' | 'ontime';
export type HeroSpeed = 1 | 3 | 8;

const SCENARIO_CHIPS: Array<{ id: HeroScenario; label: string }> = [
  { id: 'creep', label: 'Creeping delay' },
  { id: 'recover', label: 'Recovery' },
  { id: 'stale', label: 'Stale feed' },
  { id: 'ontime', label: 'On time' },
];

export function ClockBoardCard({
  journey,
  evaluation,
  simClockText,
  liveStatus = 'loading',
  liveError = null,
  lastUpdatedText = null,
  liveTrainA = null,
  liveTrainB = null,
}: {
  journey: Journey;
  evaluation: RiskEvaluation;
  simClockText: string;
  liveStatus?: LiveFetchStatus;
  liveError?: string | null;
  lastUpdatedText?: string | null;
  liveTrainA?: LiveTrainData | null;
  liveTrainB?: LiveTrainData | null;
}) {
  const fromName =
    STATION_BY_CODE[journey.trainA.fromCode]?.name.replace(' Jn', '') ?? journey.trainA.fromCode;
  const midName =
    STATION_BY_CODE[journey.interchangeCode]?.name.replace(' Jn', '') ?? journey.interchangeCode;

  const isUnavailable = liveStatus === 'error';
  const staleDim = isUnavailable ? { opacity: 0.6 } : undefined;

  const aStart = liveTrainA?.startTime ?? '--:--';
  const aWait = liveTrainA?.waitMinutes !== null && liveTrainA?.waitMinutes !== undefined ? `${liveTrainA.waitMinutes}m` : '--';
  const aDue = liveTrainA?.scheduledArrival ?? '--:--';
  const aEst = liveTrainA?.estimatedArrival ?? '--:--';
  const aDep = liveTrainA?.scheduledDeparture ?? '--:--';
  const aDepEst = liveTrainA?.estimatedDeparture ?? '--:--';

  const bStart = liveTrainB?.startTime ?? '--:--';
  const bWait = liveTrainB?.waitMinutes !== null && liveTrainB?.waitMinutes !== undefined ? `${liveTrainB.waitMinutes}m` : '--';
  const bDue = liveTrainB?.scheduledArrival ?? '--:--';
  const bEst = liveTrainB?.estimatedArrival ?? '--:--';
  const bDep = liveTrainB?.scheduledDeparture ?? '--:--';
  const bDepEst = liveTrainB?.estimatedDeparture ?? '--:--';

  return (
    <section className="fm-board">
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="mb-1 text-[10px] font-semibold tracking-[0.14em] opacity-65">
            LOCAL TIME
          </div>
          <SplitFlapText text={simClockText} size="lg" />
        </div>
        <div className="text-right" style={staleDim}>
          <div className="mb-1 text-[10px] font-semibold tracking-[0.14em] opacity-65">
            LIKELY SPARE MIN
          </div>
          <SplitFlapText
            text={
              evaluation.nominalBufferMinutes !== null
                ? formatSignedMinutes(evaluation.nominalBufferMinutes).replace('m', '')
                : '--'
            }
            size="lg"
          />
        </div>
      </div>

      {isUnavailable && (
        <div
          role="alert"
          className="mt-2.5 rounded-lg border px-2.5 py-2 text-[11px] font-medium"
          style={{
            background: 'rgba(214,64,69,0.2)',
            borderColor: 'rgba(214,64,69,0.55)',
            color: '#FFD1D3',
          }}
        >
          <b>Live data unavailable</b>
          {liveError ? ` — ${liveError}` : ''}
          {lastUpdatedText ? ` (last updated ${lastUpdatedText})` : ''}
        </div>
      )}

      {/* Train A */}
      <div
        className="mt-2.5 flex justify-between gap-2 border-t border-dashed pt-2.5 font-mono text-[12px]"
        style={{ borderColor: 'rgba(255,255,255,0.2)', ...staleDim }}
      >
        <div>
          <div>
            A · {journey.trainA.trainNo} · {fromName} → {midName}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] opacity-85">
            <span>START {aStart}</span>
            <span>WAIT {aWait}</span>
            <span>
              DEPART {aDep}
              {aDepEst !== '--:--' ? ` (est ${aDepEst})` : ''}
            </span>
          </div>
        </div>
        <span className="shrink-0 text-right">
          due {aDue}
          <br />
          <b
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              fontSize: '17px',
              letterSpacing: '0.04em',
              color: '#fff',
            }}
          >
            est {aEst}
          </b>
        </span>
      </div>

      {/* Train B */}
      <div
        className="mt-2.5 flex justify-between gap-2 border-t border-dashed pt-2.5 font-mono text-[12px]"
        style={{ borderColor: 'rgba(255,255,255,0.2)', ...staleDim }}
      >
        <div>
          <div>
            B · {journey.trainB.trainNo} · {midName} →{' '}
            {STATION_BY_CODE[journey.trainB.toCode]?.name ?? journey.trainB.toCode}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] opacity-85">
            <span>START {bStart}</span>
            <span>WAIT {bWait}</span>
            <span>
              DEPART {bDep}
              {bDepEst !== '--:--' ? ` (est ${bDepEst})` : ''}
            </span>
          </div>
        </div>
        <span className="shrink-0 text-right">
          due {bDue}
          <br />
          <b
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              fontSize: '17px',
              letterSpacing: '0.04em',
              color: '#fff',
            }}
          >
            est {bEst}
          </b>
        </span>
      </div>
    </section>
  );
}

export function StatusCard({
  journey,
  evaluation,
  alternatives,
  platformKnown,
  onOpenAlternatives,
}: {
  journey: Journey;
  evaluation: RiskEvaluation;
  alternatives: AlternativeTrain[];
  platformKnown: boolean;
  onOpenAlternatives: () => void;
}) {
  const toName =
    STATION_BY_CODE[journey.trainB.toCode]?.name.replace(' Central', '') ?? journey.trainB.toCode;
  const feasibleCount = alternatives.filter((a) => a.feasibility !== 'Unlikely').length;

  return (
    <section className="fm-card tk">
      <div className="flex items-center gap-3">
        <StatusBadge status={evaluation.status} />
        <ConfidenceRing confidence={evaluation.confidence} />
      </div>

      <p className="mt-3.5 text-[14px] leading-snug" style={{ color: 'var(--ink)' }}>
        {evaluation.explanation}
      </p>

      <BufferMeter
        best={evaluation.bestBufferMinutes}
        nominal={evaluation.nominalBufferMinutes}
        conservative={evaluation.conservativeBufferMinutes}
      />

      <p className="mt-2.5 text-[13px]" style={{ color: 'var(--mute)' }}>
        {platformKnown
          ? `Platform known: footbridge, about ${Math.round(evaluation.transfer.minMinutes)}–${Math.round(evaluation.transfer.maxMinutes)} min walk.`
          : 'Platform unknown: adds up to 8 min of uncertainty. Estimated, not measured.'}
      </p>

      <div className="mt-3">
        <button type="button" onClick={onOpenAlternatives} className="fm-btn go">
          Next trains to {toName} ({feasibleCount})
        </button>
      </div>
    </section>
  );
}

export function MapCard({
  journey,
  evaluation,
  dark,
}: {
  journey: Journey;
  evaluation: RiskEvaluation;
  dark: boolean;
}) {
  return (
    <section className="fm-card fm-map-panel-card">
      <h3 className="fm-heading">LIVE ROUTE · LEAFLET</h3>
      <LiveRouteMap journey={journey} evaluation={evaluation} dark={dark} height={420} />
      <p className="mt-2 text-[12px]" style={{ color: 'var(--mute)' }}>
        Fog over the map = how unsure Fog Mode is. The ring marks the interchange transfer window.
        Route is approximate.
      </p>
    </section>
  );
}

export function DemoControlsCard({
  scenario,
  speed,
  platformKnown,
  finished,
  paused,
  onSelectScenario,
  onTogglePause,
  onRestart,
  onCycleSpeed,
  onTogglePlatformKnown,
  onAddDelay,
}: {
  scenario: HeroScenario;
  speed: HeroSpeed;
  platformKnown: boolean;
  finished: boolean;
  paused: boolean;
  onSelectScenario: (scenario: HeroScenario) => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onCycleSpeed: () => void;
  onTogglePlatformKnown: () => void;
  onAddDelay: () => void;
}) {
  return (
    <section className="fm-card">
      <h3 className="fm-heading">DEMO CONTROLS</h3>

      {/* Row 1: scenario chips */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
        {SCENARIO_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => onSelectScenario(chip.id)}
            className={`fm-btn ${scenario === chip.id ? 'on' : ''}`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Row 2: action buttons */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        <button type="button" onClick={onTogglePause} className="fm-btn">
          {finished ? 'Done' : paused ? 'Resume' : 'Pause'}
        </button>
        <button type="button" onClick={onRestart} className="fm-btn">
          Restart
        </button>
        <button type="button" onClick={onCycleSpeed} className="fm-btn">
          Speed {speed}×
        </button>
        <button
          type="button"
          onClick={onTogglePlatformKnown}
          className={`fm-btn ${platformKnown ? 'on' : ''}`}
        >
          Platform known: {platformKnown ? 'on' : 'off'}
        </button>
        <button type="button" onClick={onAddDelay} className="fm-btn">
          +10 min delay
        </button>
      </div>
    </section>
  );
}
