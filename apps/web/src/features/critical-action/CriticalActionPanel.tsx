import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getIstDateString } from '@fog-mode/shared';
import { useFogMode } from '../../context/FogModeContext';
import {
  getAvailability,
  getCandidateMockTrains,
  rankBackupTrains,
  type RankedBackupTrain,
  type SeatClassCode,
  type TrainAvailability,
} from '../backup-seat-finder';
import { useJourneyLifecycle } from '../journey-lifecycle';

interface ResolvedOutcome {
  headline: string;
  detail: string;
}

export function CriticalActionPanel() {
  const navigate = useNavigate();
  const { journey, snap, setSelectedBookingTrainNo } = useFogMode();
  const { resetJourney, isReady, isIdle } = useJourneyLifecycle();

  const isCritical = snap.evaluation.status === 'CRITICAL' && !isReady && !isIdle;
  const [items, setItems] = useState<TrainAvailability[]>([]);
  const [loading, setLoading] = useState(false);
  const [outcome, setOutcome] = useState<ResolvedOutcome | null>(null);

  const serviceDate = useMemo(
    () => getIstDateString(journey.trainB.scheduledDepartureUtc),
    [journey.trainB.scheduledDepartureUtc],
  );

  // Reset outcome when simulation returns to start / non-critical before action
  useEffect(() => {
    if (isReady || isIdle) {
      setOutcome(null);
    }
  }, [isReady, isIdle]);

  useEffect(() => {
    if (!isCritical) return;
    let cancelled = false;
    setLoading(true);
    const candidates = getCandidateMockTrains(serviceDate);
    Promise.all(
      candidates.map((tNo) =>
        getAvailability(tNo, serviceDate, journey.interchangeCode, journey.trainB.toCode),
      ),
    )
      .then((results) => {
        if (!cancelled) {
          setItems(results.filter((x): x is TrainAvailability => Boolean(x)));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isCritical, serviceDate, journey.interchangeCode, journey.trainB.toCode]);

  const topBackup = useMemo<RankedBackupTrain | null>(() => {
    if (items.length === 0) return null;
    const ranked = rankBackupTrains(items, 'SL', 1);
    return ranked[0] ?? null;
  }, [items]);

  if (!isCritical && !outcome) return null;

  const minsToTrainB = Math.max(0, Math.round(snap.evaluation.minutesUntilTrainBDeparture));
  const bestCls: SeatClassCode | null = topBackup?.bestClass ?? null;
  const bestClsInfo = bestCls ? topBackup?.availability.classes[bestCls] : null;
  const seatsLabel = bestClsInfo
    ? bestClsInfo.status === 'AVAILABLE'
      ? `${bestClsInfo.seats ?? 0} seats`
      : bestClsInfo.status
    : 'Check availability';

  if (outcome) {
    return (
      <section
        className="fm-card overflow-hidden p-0"
        aria-label="Connection resolved outcome"
        style={{ borderColor: 'var(--line)' }}
      >
        <div className="h-1 w-full" style={{ background: '#1f9d55' }} />
        <div className="p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span
              className="rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white"
              style={{ background: '#1f9d55' }}
            >
              RESOLVED
            </span>
            <span className="font-mono text-[11px]" style={{ color: 'var(--mute)' }}>
              SIMULATED
            </span>
          </div>
          <p className="mb-1 text-sm font-semibold" style={{ color: 'var(--ink)' }}>
            {outcome.headline}
          </p>
          <p className="mb-3 text-xs" style={{ color: 'var(--mute)' }}>
            {outcome.detail}
          </p>
          <button
            type="button"
            onClick={() => {
              setOutcome(null);
              resetJourney();
            }}
            className="fm-btn"
          >
            Reset demo
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      className="fm-card overflow-hidden p-0 transition-all duration-300 ease-out"
      aria-label="Critical connection action panel"
      style={{ borderColor: 'var(--line)' }}
    >
      {/* Thin red status bar only; body stays neutral */}
      <div className="h-1 w-full" style={{ background: '#d64545' }} />
      <div className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white"
              style={{ background: '#d64545' }}
            >
              CRITICAL
            </span>
            <span className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
              Action recommended
            </span>
          </div>
          <span className="font-mono text-xs tabular" style={{ color: 'var(--mute)' }}>
            Train {journey.trainB.trainNo} departs in {minsToTrainB} min
          </span>
        </div>

        {loading && !topBackup ? (
          <p className="mb-3 text-xs" style={{ color: 'var(--mute)' }}>
            Checking ranked backup seats…
          </p>
        ) : topBackup ? (
          <div
            className="mb-3 rounded border p-3"
            style={{ borderColor: 'var(--line)', background: 'var(--bg-2)' }}
          >
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold" style={{ color: 'var(--ink)' }}>
                Best backup: {topBackup.availability.trainNo} · {topBackup.availability.name}
              </span>
              <span className="font-mono text-xs tabular" style={{ color: 'var(--ink-2)' }}>
                {topBackup.availability.dep} → {topBackup.availability.arr} (+{topBackup.availability.delayVsPlanMin}m vs plan)
              </span>
            </div>
            <div className="text-xs" style={{ color: 'var(--mute)' }}>
              Recommended class:{' '}
              <strong style={{ color: 'var(--ink)' }}>
                {bestCls ?? 'SL'} ({seatsLabel})
              </strong>
            </div>
          </div>
        ) : (
          <p className="mb-3 text-xs" style={{ color: 'var(--mute)' }}>
            No confirmed backup train found — you can open booking or keep your original plan.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {topBackup && (
            <button
              type="button"
              className="fm-btn go"
              onClick={() => {
                const cls = bestCls ?? 'SL';
                const delaySign = topBackup.availability.delayVsPlanMin >= 0 ? '+' : '';
                setOutcome({
                  headline: `Rebooked on ${topBackup.availability.trainNo}, ${cls}, ${seatsLabel}. New arrival ${topBackup.availability.arr} (${delaySign}${topBackup.availability.delayVsPlanMin} min vs plan).`,
                  detail: `Backup leg ${journey.interchangeCode} → ${journey.trainB.toCode} confirmed (SIMULATED).`,
                });
              }}
            >
              Take backup train
            </button>
          )}
          <button
            type="button"
            className="fm-btn"
            onClick={() => {
              if (topBackup) setSelectedBookingTrainNo(topBackup.availability.trainNo);
              navigate('/book');
            }}
          >
            Open booking
          </button>
          <button
            type="button"
            className="fm-btn"
            onClick={() =>
              setOutcome({
                headline: `Keeping original Train ${journey.trainB.trainNo} from ${journey.interchangeCode}.`,
                detail: 'We will keep watching Train A arrival and platform updates.',
              })
            }
          >
            Keep original plan
          </button>
        </div>
      </div>
    </section>
  );
}
