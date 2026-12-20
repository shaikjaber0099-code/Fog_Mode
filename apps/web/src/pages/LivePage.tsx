import { useNavigate } from 'react-router-dom';
import { formatIstTime } from '@fog-mode/shared';
import { EmptyTripState } from '../components/EmptyTripState';
import { NonHeroPlatformStrip } from '../components/NonHeroCatalogCards';
import { CoachPanel } from '../components/TrainTransition';
import { makeHeroJourney, useFogMode } from '../context/FogModeContext';
import { PlaybackControls, ReadyJourneyCard, useJourneyLifecycle } from '../features/journey-lifecycle';
import { EventTimeline, NarratorStrip } from '../features/guided-experience';
import { CriticalActionPanel } from '../features/critical-action';
import { TimeAxisHero } from '../features/departure-board';
import { t } from '../i18n/strings';
import { ClockBoardCard, StatusCard } from '../screens/LiveScreen';
import { buildWhatsAppShareUrl } from '../utils/extras';

function DelaySparkline({ values }: { values: number[] }) {
  const pts = values.length >= 2 ? values : [0, 0];
  const max = Math.max(45, ...pts);
  const w = 180;
  const h = 44;
  const poly = pts
    .map((v, i) => {
      const x = (i / (pts.length - 1)) * w;
      const y = h - 4 - (v / max) * (h - 10);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible" aria-label="Delay trend over last 60 minutes">
      <line x1="0" y1={h - 4} x2={w} y2={h - 4} stroke="var(--line)" strokeWidth="1" />
      <polyline
        fill="none"
        stroke="var(--st)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={poly}
      />
    </svg>
  );
}

function CountdownRing({ minutesLeft }: { minutesLeft: number }) {
  const clamped = Math.max(0, Math.min(105, Math.round(minutesLeft)));
  const circ = 2 * Math.PI * 22;
  const offset = circ * (1 - clamped / 105);

  return (
    <div className="relative h-14 w-14 shrink-0" aria-label={`${clamped} minutes until Train B departs`}>
      <svg width="56" height="56" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="28" cy="28" r="22" fill="none" stroke="var(--line)" strokeWidth="5" />
        <circle
          cx="28"
          cy="28"
          r="22"
          fill="none"
          stroke="var(--st)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.8s ease' }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono text-xs font-bold tabular">
        {clamped}m
      </span>
    </div>
  );
}

export function LivePage({ mobile }: { mobile: boolean }) {
  const navigate = useNavigate();
  const {
    trips,
    journey,
    snap,
    simClockText,
    platformKnown,
    settings,
    updateSettings,
    addTrip,
    startGuidedDemo,
    toast,
  } = useFogMode();
  const lifecycle = useJourneyLifecycle();
  const s = t(settings.language);

  if (trips.length === 0) {
    return (
      <EmptyTripState
        onLoadDemo={() =>
          addTrip({
            journey: makeHeroJourney(),
            alertChannel: 'in_app',
            luggageExtraMinutes: 0,
            knownPlatform: false,
            label: 'SC → BZA → MAS (12728 → 12622)',
          })
        }
      />
    );
  }

  if (lifecycle.isReady) {
    return <ReadyJourneyCard />;
  }

  const delayRounded = Math.round(snap.evaluation.delayMinutes ?? 0);
  const etaIst = snap.evaluation.estimatedArrivalUtc
    ? formatIstTime(snap.evaluation.estimatedArrivalUtc)
    : '--:--';
  const shareText = `Shaik is running ${delayRounded} min late on ${journey.trainA.trainNo}, will reach ${journey.interchangeCode} by ${etaIst} IST (status: ${snap.evaluation.status}, SIMULATED Fog Mode).`;

  return (
    <div className="fm-page-container fm-page-live">
      <TimeAxisHero />
      <CoachPanel index={0} mobile={mobile}>
        <ClockBoardCard
          journey={journey}
          evaluation={snap.evaluation}
          simClockText={simClockText}
        />
      </CoachPanel>

      <CoachPanel index={1} mobile={mobile}>
        <StatusCard
          journey={journey}
          evaluation={snap.evaluation}
          alternatives={snap.alternatives}
          platformKnown={platformKnown}
          onOpenAlternatives={() => navigate('/plan#next-trains')}
        />
      </CoachPanel>

      <CriticalActionPanel />

      {/* What should I do? action card */}
      <CoachPanel index={2} mobile={mobile}>
        <section className="fm-card">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="fm-heading mb-0">{s.whatShouldIDo}</h3>
            <button
              type="button"
              onClick={() => updateSettings({ fogBoost: !settings.fogBoost })}
              className={`fm-btn px-2.5 py-1 text-[11px] ${settings.fogBoost ? 'on' : ''}`}
              aria-pressed={settings.fogBoost}
            >
              Fog / low-vis: {settings.fogBoost ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="fm-btn"
              onClick={() => toast('Watching Train A — we will alert before buffer drops')}
            >
              {s.waitTrainA}
            </button>
            <button
              type="button"
              className="fm-btn go"
              onClick={() => navigate('/book')}
            >
              {s.rebookNow}
            </button>
            <a
              href={buildWhatsAppShareUrl(shareText)}
              target="_blank"
              rel="noopener noreferrer"
              className="fm-btn inline-flex items-center"
            >
              {s.notifySomeone}
            </a>
          </div>
        </section>
      </CoachPanel>

      {/* Delay trend sparkline + Countdown ring + Share & Guided demo */}
      <CoachPanel index={3} mobile={mobile}>
        <section className="fm-card">
          <div className="flex items-center gap-4">
            <CountdownRing minutesLeft={snap.evaluation.minutesUntilTrainBDeparture} />
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center justify-between text-[11px] font-semibold" style={{ color: 'var(--mute)' }}>
                <span>DELAY TREND (LAST 60M)</span>
                <span className="font-mono tabular">+{delayRounded}m</span>
              </div>
              <DelaySparkline values={snap.delayHistory} />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2 border-t pt-3" style={{ borderColor: 'var(--line)' }}>
            <button
              type="button"
              className="fm-btn"
              onClick={() => {
                navigator.clipboard?.writeText(shareText).catch(() => {});
                toast('Status message copied for family');
              }}
            >
              {s.shareStatus}
            </button>
            <button
              type="button"
              className="fm-btn"
              onClick={() => startGuidedDemo((path) => navigate(path))}
            >
              60s Guided demo
            </button>
          </div>
        </section>
      </CoachPanel>

      <NarratorStrip />

      <EventTimeline />

      <PlaybackControls />

      <NonHeroPlatformStrip />
    </div>
  );
}
