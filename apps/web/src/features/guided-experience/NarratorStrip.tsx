import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { makeHeroJourney, useFogMode } from '../../context/FogModeContext';

const TERM_HELP = [
  {
    term: 'Spare minutes',
    tip: 'Train B scheduled departure minus Train A estimated arrival and the platform-change window.',
  },
  {
    term: 'Confidence',
    tip: 'Forecast certainty based on telemetry freshness and whether arrival/departure platforms are announced.',
  },
  {
    term: 'Platform-change window',
    tip: 'Estimated walking time plus buffer between Train A arrival platform and Train B departure platform.',
  },
];

export function NarratorStrip() {
  const navigate = useNavigate();
  const { journey, snap, trips, guidedDemo, addTrip, startGuidedDemo, stopGuidedDemo } = useFogMode();
  const [activeTip, setActiveTip] = useState<string | null>(null);
  const [demoCompleted, setDemoCompleted] = useState(false);

  const latestAlert = snap.alerts.length > 0 ? snap.alerts[snap.alerts.length - 1] : null;
  const delayMin = Math.round(snap.evaluation.delayMinutes ?? 0);
  const spareMin = Math.round(snap.evaluation.conservativeBufferMinutes ?? 0);

  const narratorLine = guidedDemo.active
    ? guidedDemo.caption
    : latestAlert
      ? `${latestAlert.title}: ${latestAlert.message}`
      : `Train ${journey.trainA.trainNo} is ${delayMin} min late. ${
          spareMin >= 0
            ? `You still have +${spareMin} min spare.`
            : `Short by ${Math.abs(spareMin)} min.`
        }`;

  const handleWatch60sDemo = () => {
    setDemoCompleted(false);
    if (trips.length === 0) {
      addTrip({
        journey: makeHeroJourney(),
        alertChannel: 'in_app',
        luggageExtraMinutes: 0,
        knownPlatform: false,
        label: 'SC → BZA → MAS (12728 → 12622)',
      });
    }
    startGuidedDemo((path) => navigate(path));
    window.setTimeout(() => setDemoCompleted(true), 60_500);
  };

  return (
    <section className="fm-card" aria-label="Live narrator and guide">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase"
            style={{ borderColor: 'var(--line)', color: 'var(--ink-2)' }}
          >
            {snap.evaluation.status}
          </span>
          <span
            className="rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase"
            style={{ background: '#E8A317', color: '#1b1400' }}
          >
            SIMULATED
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {guidedDemo.active ? (
            <button type="button" onClick={stopGuidedDemo} className="fm-btn px-2.5 py-1 text-xs">
              Stop demo ({guidedDemo.progress}%)
            </button>
          ) : (
            <button type="button" onClick={handleWatch60sDemo} className="fm-btn go px-2.5 py-1 text-xs">
              Watch 60-second demo
            </button>
          )}
          {demoCompleted && !guidedDemo.active && (
            <button type="button" onClick={() => navigate('/trip/new')} className="fm-btn px-2.5 py-1 text-xs">
              Try your own journey
            </button>
          )}
        </div>
      </div>

      <p className="mb-2 text-sm font-medium" style={{ color: 'var(--ink)' }}>
        {narratorLine}
      </p>

      <div className="flex flex-wrap items-center gap-2 border-t pt-2" style={{ borderColor: 'var(--line)' }}>
        <span className="font-mono text-[10px] uppercase" style={{ color: 'var(--mute)' }}>
          Terms:
        </span>
        {TERM_HELP.map((item) => {
          const isOpen = activeTip === item.term;
          return (
            <button
              key={item.term}
              type="button"
              title={item.tip}
              onClick={() => setActiveTip(isOpen ? null : item.term)}
              className="rounded border px-2 py-0.5 text-[11px]"
              style={{ borderColor: 'var(--line)', color: 'var(--ink-2)' }}
              aria-expanded={isOpen}
            >
              {item.term} ?
            </button>
          );
        })}
      </div>

      {activeTip && (
        <p className="mt-2 rounded border px-2.5 py-1.5 text-xs" style={{ borderColor: 'var(--line)', color: 'var(--mute)' }}>
          <strong style={{ color: 'var(--ink)' }}>{activeTip}:</strong>{' '}
          {TERM_HELP.find((t) => t.term === activeTip)?.tip}
        </p>
      )}
    </section>
  );
}
