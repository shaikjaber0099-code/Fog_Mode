import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { formatIstTime, STATION_BY_CODE } from '@fog-mode/shared';
import { LiveRouteMap } from '../components/LiveRouteMap';
import { ExtendedDemoControls } from '../components/ExtendedDemoControls';
import { NonHeroNextTrains } from '../components/NonHeroCatalogCards';
import { BackupOptions, SimulateMissedButton } from '../features/backup-seat-finder';
import { getActiveBackupDefaults } from '../features/custom-journey';
import { CoachPanel } from '../components/TrainTransition';
import { useFogMode } from '../context/FogModeContext';
import { ALTERNATE_FALLBACKS, BZA_FACILITIES } from '../data/stations';
import { DemoControlsCard } from '../screens/LiveScreen';
import { estimatePlatformWalkMinutes } from '../utils/extras';

const CHIP_COLORS = {
  Comfortable: { bg: 'var(--safe)', color: '#fff' },
  Tight: { bg: 'var(--risk)', color: '#1b1400' },
  Unlikely: { bg: 'var(--crit)', color: '#fff' },
};

export function PlanPage({ mobile }: { mobile: boolean }) {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const nextTrainsRef = useRef<HTMLElement | null>(null);
  const {
    journey,
    snap,
    scenario,
    speed,
    platformKnown,
    finished,
    paused,
    dark,
    selectScenario,
    togglePause,
    restart,
    cycleSpeed,
    togglePlatformKnown,
    addDelay,
    setSelectedBookingTrainNo,
    toast,
  } = useFogMode();

  const [pfFrom, setPfFrom] = useState(1);
  const [pfTo, setPfTo] = useState(4);
  const walkEst = estimatePlatformWalkMinutes(pfFrom, pfTo, journey.preferences.needsStepFree);

  useEffect(() => {
    if (hash === '#next-trains' && nextTrainsRef.current) {
      const t = window.setTimeout(() => {
        nextTrainsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 280);
      return () => window.clearTimeout(t);
    }
  }, [hash]);

  const fromSt = STATION_BY_CODE[journey.trainA.fromCode];
  const midSt = STATION_BY_CODE[journey.interchangeCode];
  const toSt = STATION_BY_CODE[journey.trainB.toCode];

  return (
    <div className="fm-page-container fm-page-plan">
      {/* Leaflet live route map (GeoMap, full height card) */}
      <CoachPanel index={0} mobile={mobile}>
        <section className="fm-card fm-plan-map-card">
          <h3 className="fm-heading">LIVE ROUTE · LEAFLET</h3>
          <LiveRouteMap
            journey={journey}
            evaluation={snap.evaluation}
            dark={dark}
            height={460}
          />
          <p className="mt-2 text-[12px]" style={{ color: 'var(--mute)' }}>
            Fog over the map = how unsure Fog Mode is. The pulse ring marks the interchange transfer
            window. Use the stack icon to switch Streets / Satellite or toggle railways.
          </p>
        </section>
      </CoachPanel>

      {/* Train A / B details */}
      <CoachPanel index={1} mobile={mobile}>
        <section className="fm-card">
          <h3 className="fm-heading">TRAIN A &amp; B DETAILS</h3>
          <div className="space-y-2.5 text-[13px]">
            <div
              className="flex items-start justify-between gap-2 border-b border-dashed pb-2.5"
              style={{ borderColor: 'var(--line)' }}
            >
              <div>
                <div className="font-mono text-[11px]" style={{ color: 'var(--mute)' }}>
                  A · {journey.trainA.trainNo}
                </div>
                <div className="font-semibold" style={{ color: 'var(--ink)' }}>
                  {fromSt?.name.replace(' Jn', '') ?? journey.trainA.fromCode} →{' '}
                  {midSt?.name.replace(' Jn', '') ?? journey.interchangeCode}
                </div>
                <div className="text-[12px]" style={{ color: 'var(--mute)' }}>
                  {platformKnown
                    ? 'Platform known: PF 1 → PF 4'
                    : 'Platform unknown (12–20 min transfer)'}
                </div>
              </div>
              <div className="text-right font-mono tabular">
                <div className="text-[11px]" style={{ color: 'var(--mute)' }}>
                  due {formatIstTime(journey.trainA.scheduledArrivalUtc)}
                </div>
                <div className="font-bold" style={{ color: 'var(--ink)' }}>
                  est{' '}
                  {snap.evaluation.estimatedArrivalUtc
                    ? formatIstTime(snap.evaluation.estimatedArrivalUtc)
                    : '--:--'}
                </div>
              </div>
            </div>

            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[11px]" style={{ color: 'var(--mute)' }}>
                  B · {journey.trainB.trainNo}
                </div>
                <div className="font-semibold" style={{ color: 'var(--ink)' }}>
                  {midSt?.name.replace(' Jn', '') ?? journey.interchangeCode} →{' '}
                  {toSt?.name ?? journey.trainB.toCode}
                </div>
                <div className="text-[12px]" style={{ color: 'var(--mute)' }}>
                  PF {snap.evaluation.trainBPlatform ?? '4'} · Pace: {journey.preferences.pace}
                </div>
              </div>
              <div className="text-right font-mono tabular">
                <div className="text-[11px]" style={{ color: 'var(--mute)' }}>
                  departs
                </div>
                <div className="font-bold" style={{ color: 'var(--ink)' }}>
                  {formatIstTime(journey.trainB.scheduledDepartureUtc)}
                </div>
              </div>
            </div>
          </div>
        </section>
      </CoachPanel>

      {/* Alternative routes panel (next 6 trains + tap layoutId -> /book + bus/flight fallbacks) */}
      <CoachPanel index={2} mobile={mobile}>
        <section id="next-trains" ref={nextTrainsRef} className="fm-card scroll-mt-20">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="fm-heading mb-0">NEXT TRAINS · VIJAYAWADA → CHENNAI</h3>
            <button type="button" onClick={() => navigate('/book')} className="fm-btn go text-xs">
              Open booking flow
            </button>
          </div>
          <div>
            {snap.alternatives.slice(0, 6).map((alt) => {
              const chip = CHIP_COLORS[alt.feasibility];
              return (
                <motion.button
                  key={`${alt.trainNo}-${alt.departureUtc}`}
                  type="button"
                  layoutId={`book-train-${alt.trainNo}`}
                  onClick={() => {
                    setSelectedBookingTrainNo(alt.trainNo);
                    navigate('/book');
                  }}
                  className="flex w-full items-center gap-2.5 border-t py-2.5 text-left first:border-t-0 hover:opacity-85"
                  style={{ borderColor: 'var(--line)', background: 'transparent' }}
                >
                  <div
                    className="w-14 shrink-0 font-mono text-[12px] font-semibold tabular"
                    style={{ color: 'var(--mute)' }}
                  >
                    {alt.trainNo}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className="truncate text-[14px] font-semibold"
                      style={{ color: 'var(--ink)' }}
                    >
                      {alt.trainName}
                    </div>
                    <div
                      className="font-mono text-[11px] tabular"
                      style={{ color: 'var(--mute)' }}
                    >
                      dep {formatIstTime(alt.departureUtc)} → arr {formatIstTime(alt.arrivalUtc)}{' '}
                      · {alt.verificationLabel}
                    </div>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold"
                    style={{ background: chip.bg, color: chip.color }}
                  >
                    {alt.feasibility}
                  </span>
                </motion.button>
              );
            })}
          </div>

          {/* Alternate station, bus & flight fallback suggestions */}
          <div className="mt-3 grid gap-2 border-t pt-3 sm:grid-cols-3" style={{ borderColor: 'var(--line)' }}>
            {ALTERNATE_FALLBACKS.map((fb) => (
              <div
                key={fb.id}
                className="rounded-xl border p-2.5 text-xs"
                style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
              >
                <div className="font-mono text-[10px] font-bold uppercase" style={{ color: 'var(--info)' }}>
                  {fb.type}
                </div>
                <div className="mt-0.5 font-semibold" style={{ color: 'var(--ink)' }}>
                  {fb.title}
                </div>
                <div className="mt-0.5 text-[11px]" style={{ color: 'var(--mute)' }}>
                  {fb.detail}
                </div>
                <div className="mt-1 font-mono text-[10px]" style={{ color: 'var(--ink)' }}>
                  {fb.duration}
                </div>
              </div>
            ))}
          </div>

          <p className="mt-2 text-[11px]" style={{ color: 'var(--mute)' }}>
            SIMULATED timetable &amp; fallback info. Availability not verified. No real booking.
          </p>
        </section>
      </CoachPanel>

      {/* Platform-change walking-time estimator + Station facilities */}
      <CoachPanel index={3} mobile={mobile}>
        <div className="grid gap-3 md:grid-cols-2">
          <section className="fm-card mb-0">
            <h3 className="fm-heading">PLATFORM WALK ESTIMATOR</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                Arrival PF
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={pfFrom}
                  onChange={(e) => setPfFrom(Number(e.target.value))}
                  className="fm-input"
                />
              </label>
              <label className="text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                Departure PF
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={pfTo}
                  onChange={(e) => setPfTo(Number(e.target.value))}
                  className="fm-input"
                />
              </label>
            </div>
            <div className="mt-3 rounded-xl border p-2.5 text-xs" style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}>
              <b className="font-mono text-base">
                {walkEst.minutes[0]}–{walkEst.minutes[1]} min
              </b>
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--mute)' }}>
                {walkEst.note}
              </p>
            </div>
          </section>

          <section className="fm-card mb-0">
            <h3 className="fm-heading">BZA STATION FACILITIES</h3>
            <ul className="m-0 list-none space-y-1.5 p-0 text-xs">
              {BZA_FACILITIES.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    onClick={() => toast(`${f.name} · ${f.platform} — ${f.note}`)}
                    className="flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left hover:opacity-85"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
                  >
                    <span>
                      <b>{f.name}</b> <span style={{ color: 'var(--mute)' }}>({f.category})</span>
                    </span>
                    <span className="font-mono text-[10px]" style={{ color: 'var(--info)' }}>
                      {f.platform}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </CoachPanel>

      {/* Demo Controls (exact 2 horizontal wrapping rows unchanged) */}
      <CoachPanel index={4} mobile={mobile} className="mt-3">
        <DemoControlsCard
          scenario={scenario}
          speed={speed}
          platformKnown={platformKnown}
          finished={finished}
          paused={paused}
          onSelectScenario={selectScenario}
          onTogglePause={togglePause}
          onRestart={restart}
          onCycleSpeed={cycleSpeed}
          onTogglePlatformKnown={togglePlatformKnown}
          onAddDelay={addDelay}
        />
        <NonHeroNextTrains />
        <ExtendedDemoControls />
        <SimulateMissedButton />
        <BackupOptions
          key={journey.id}
          defaultPreferredClass={getActiveBackupDefaults(journey.id).preferredClass}
        />
      </CoachPanel>
    </div>
  );
}
