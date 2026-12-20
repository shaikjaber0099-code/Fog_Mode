import { formatIstTime } from '@fog-mode/shared';
import { useFogMode } from '../../context/FogModeContext';
import { useJourneyLifecycle } from './journeyLifecycleStore';

export function ReadyJourneyCard() {
  const { journey, simClockText, activeTrip } = useFogMode();
  const { startJourney } = useJourneyLifecycle();

  const legADep = formatIstTime(journey.trainA.scheduledDepartureUtc);
  const legAArr = formatIstTime(journey.trainA.scheduledArrivalUtc);
  const legBDep = formatIstTime(journey.trainB.scheduledDepartureUtc);
  const legBArr = formatIstTime(journey.trainB.scheduledArrivalUtc);

  return (
    <div className="fm-page-container fm-page-live">
      <section className="fm-card" aria-label="Journey ready to start">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider"
            style={{
              borderColor: 'var(--line)',
              color: 'var(--ink-2)',
              background: 'var(--bg-2)',
            }}
          >
            READY · SIMULATED
          </span>
          <span className="font-mono text-xs tabular" style={{ color: 'var(--mute)' }}>
            Sim clock {simClockText} IST
          </span>
        </div>

        <h2 className="mb-1 text-xl font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
          {journey.trainA.fromCode} → {journey.interchangeCode} → {journey.trainB.toCode}
        </h2>
        <p className="mb-4 text-sm" style={{ color: 'var(--mute)' }}>
          {activeTrip?.label ?? `${journey.trainA.trainNo} → ${journey.trainB.trainNo}`}
        </p>

        <div
          className="mb-4 grid gap-3 rounded border p-3 sm:grid-cols-2"
          style={{ borderColor: 'var(--line)', background: 'var(--bg-2)' }}
        >
          <div>
            <div className="font-mono text-[11px] uppercase" style={{ color: 'var(--mute)' }}>
              Leg A · {journey.trainA.trainNo}
            </div>
            <div className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
              {journey.trainA.trainName}
            </div>
            <div className="font-mono text-xs tabular" style={{ color: 'var(--ink-2)' }}>
              {journey.trainA.fromCode} {legADep} → {journey.interchangeCode} {legAArr}
            </div>
          </div>

          <div>
            <div className="font-mono text-[11px] uppercase" style={{ color: 'var(--mute)' }}>
              Leg B · {journey.trainB.trainNo}
            </div>
            <div className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
              {journey.trainB.trainName}
            </div>
            <div className="font-mono text-xs tabular" style={{ color: 'var(--ink-2)' }}>
              {journey.interchangeCode} {legBDep} → {journey.trainB.toCode} {legBArr}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={startJourney}
            className="fm-btn go px-5 py-2.5 text-sm font-semibold"
          >
            Start journey
          </button>
          <span className="text-xs" style={{ color: 'var(--mute)' }}>
            Simulation: no real train data is used.
          </span>
        </div>
      </section>
    </div>
  );
}
