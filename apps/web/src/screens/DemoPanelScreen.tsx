import { useState } from 'react';
import { FastForward, FlaskConical, Play, RotateCcw } from 'lucide-react';
import {
  SIMULATION_SCENARIOS,
  type RiskEvaluation,
  type SimScenarioId,
  type SimSpeed,
  type SimulationState,
} from '@fog-mode/shared';
import { StatusBadge } from '../components/StatusBadge';

interface DemoPanelScreenProps {
  journeyId: string;
  simulation: SimulationState | null;
  evaluation: RiskEvaluation;
  onSetScenario: (scenario: SimScenarioId, speed?: SimSpeed) => Promise<void>;
  onInject: (payload: {
    manualDelayMinutes?: number | null;
    staleFeed?: boolean;
    missingPlatform?: boolean;
    platformChanged?: boolean;
    providerOutage?: boolean;
    conflict?: boolean;
    speed?: SimSpeed;
    advanceMinutes?: number;
  }) => Promise<void>;
  onGoLive: () => void;
}

const SPEEDS: SimSpeed[] = [1, 5, 20];

/**
 * Screen 7: Demo control panel (SIMULATED) per PRD Section 6.7 & 10.
 */
export function DemoPanelScreen({
  simulation,
  evaluation,
  onSetScenario,
  onInject,
  onGoLive,
}: DemoPanelScreenProps) {
  const [busy, setBusy] = useState(false);
  const [sliderDelay, setSliderDelay] = useState<number>(
    Math.max(0, Math.round(evaluation.delayMinutes ?? 10)),
  );

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-board text-3xl font-bold uppercase tracking-wide text-ink">
              Demo Control Panel
            </h1>
            <span className="inline-flex items-center gap-1 rounded bg-[#E8A317] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0E1B2C]">
              <FlaskConical className="h-3 w-3" />
              SIMULATED
            </span>
          </div>
          <p className="text-xs text-steel">
            Trigger failure modes live to test risk, fog density, hysteresis, and alert deduplication.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={evaluation.status} size="sm" />
          <button
            type="button"
            onClick={onGoLive}
            className="min-h-[40px] rounded-xl bg-ink px-3.5 text-xs font-semibold text-surface"
          >
            View live screen
          </button>
        </div>
      </div>

      {/* Speed & time step controls */}
      <section className="ticket-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-ink">Simulation speed</p>
          <p className="font-mono text-[11px] text-steel tabular">
            Elapsed: {Math.round((simulation?.elapsedSimMinutes ?? 0) * 10) / 10}m · Ticks:{' '}
            {simulation?.tickCount ?? 0} · Conflicts: {simulation?.conflictsRecorded ?? 0} · Dupes
            ignored: {simulation?.duplicatesIgnored ?? 0}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SPEEDS.map((spd) => (
            <button
              key={spd}
              type="button"
              disabled={busy}
              onClick={() => run(() => onInject({ speed: spd }))}
              className={`min-h-[40px] rounded-lg border px-3 font-mono text-xs font-bold transition ${
                simulation?.speed === spd
                  ? 'border-ink bg-ink text-surface'
                  : 'border-borderline bg-mist text-ink hover:bg-fog'
              }`}
            >
              {spd}x
            </button>
          ))}
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => onInject({ advanceMinutes: 3 }))}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-borderline bg-mist px-3 text-xs font-semibold text-ink hover:bg-fog"
          >
            <FastForward className="h-3.5 w-3.5" />
            +3m step
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => onSetScenario('creeping_delay', 20))}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-[#E8A317] px-3 text-xs font-bold text-[#0E1B2C]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Hero demo (20x)
          </button>
        </div>
      </section>

      {/* Sliders and fault-injection toggles */}
      <section className="ticket-card space-y-4 p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-board text-xl font-bold uppercase tracking-wide text-ink">
            Manual Injections
          </h2>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(() =>
                onInject({
                  manualDelayMinutes: null,
                  staleFeed: false,
                  missingPlatform: false,
                  platformChanged: false,
                  providerOutage: false,
                  conflict: false,
                }),
              )
            }
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-steel hover:bg-ink/5 hover:text-ink"
          >
            <RotateCcw className="h-3 w-3" />
            Clear overrides
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink">Train A delay override</span>
            <span className="font-mono font-bold tabular text-ink">+{sliderDelay} min</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={90}
              value={sliderDelay}
              onChange={(e) => setSliderDelay(Number(e.target.value))}
              className="w-full accent-[#0E1B2C]"
              aria-label="Train A delay minutes"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => onInject({ manualDelayMinutes: sliderDelay }))}
              className="min-h-[40px] shrink-0 rounded-lg bg-ink px-3.5 text-xs font-semibold text-surface"
            >
              Apply
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            {
              label: 'Stale feed (>14m)',
              active: Boolean(simulation?.staleFeedInjected),
              onClick: () => run(() => onInject({ staleFeed: !simulation?.staleFeedInjected })),
            },
            {
              label: 'Platform unknown',
              active: Boolean(simulation?.missingPlatformInjected),
              onClick: () =>
                run(() => onInject({ missingPlatform: !simulation?.missingPlatformInjected })),
            },
            {
              label: 'Platform jump (1→10)',
              active: Boolean(simulation?.platformChangedInjected),
              onClick: () =>
                run(() => onInject({ platformChanged: !simulation?.platformChangedInjected })),
            },
            {
              label: 'Provider outage',
              active: Boolean(simulation?.providerOutageInjected),
              onClick: () =>
                run(() => onInject({ providerOutage: !simulation?.providerOutageInjected })),
            },
          ].map((tgl) => (
            <button
              key={tgl.label}
              type="button"
              disabled={busy}
              onClick={tgl.onClick}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                tgl.active
                  ? 'border-[#D64045] bg-[#D64045]/14 text-[#A02328] dark:text-[#FF8C90]'
                  : 'border-borderline bg-mist text-ink hover:bg-fog'
              }`}
            >
              <div>{tgl.label}</div>
              <div className="mt-0.5 font-mono text-[10px] opacity-75">
                {tgl.active ? 'ACTIVE' : 'OFF'}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* All 9 Scenarios */}
      <section className="space-y-2">
        <h2 className="font-board text-xl font-bold uppercase tracking-wide text-ink">
          Scenarios ({SIMULATION_SCENARIOS.length})
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {SIMULATION_SCENARIOS.map((sc) => {
            const active = simulation?.scenario === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                disabled={busy}
                onClick={() => run(() => onSetScenario(sc.id, sc.isHero ? 20 : simulation?.speed ?? 5))}
                className={`ticket-card p-4 text-left transition hover:border-ink/40 ${
                  active ? 'ring-2 ring-ink' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-ink">{sc.name}</h3>
                      {sc.isHero && (
                        <span className="rounded bg-[#E8A317] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0E1B2C]">
                          HERO
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-medium text-steel">{sc.tagline}</p>
                  </div>
                  <span className="rounded-md bg-ink/[0.06] px-2 py-0.5 font-mono text-[10px] text-ink">
                    {active ? 'RUNNING' : 'Load'}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-snug text-steel">{sc.description}</p>
                <p className="mt-2 font-mono text-[10px] font-semibold text-[#2F6FDE]">
                  Expected: {sc.expectedOutcome}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
