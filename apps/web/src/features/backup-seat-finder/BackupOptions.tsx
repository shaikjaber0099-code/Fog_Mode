import { useCallback, useEffect, useMemo, useState } from 'react';
import { getIstDateString } from '@fog-mode/shared';
import { useFogMode } from '../../context/FogModeContext';
import { buildBackupAlertCopy } from './alertCopy';
import {
  getAvailability,
  getAvailabilitySourceMode,
  getCandidateMockTrains,
  getMinutesSinceFetch,
} from './availabilityProvider';
import { BackupSheet } from './BackupSheet';
import { ClassChip } from './ClassChip';
import { rankBackupTrains } from './ranker';
import type { RankedBackupTrain, SeatClassCode, TrainAvailability } from './types';

const PREF_CLASSES: SeatClassCode[] = ['SL', '3A', '3E', '2A', '1A', 'CC', 'EC', '2S'];

/**
 * Read-only additive module: reads existing connection status from useFogMode()
 * and displays class-wise backup seat availability when AT_RISK or CRITICAL (Missed).
 * Never mutates existing risk, delay, alert, or routing state.
 */
export function BackupOptions({ defaultPreferredClass = 'SL' }: { defaultPreferredClass?: SeatClassCode }) {
  const { journey, snap } = useFogMode();
  const status = snap.evaluation.status;
  const active = status === 'AT_RISK' || status === 'CRITICAL';

  const [passengers, setPassengers] = useState(1);
  const [preferredClass, setPreferredClass] = useState<SeatClassCode>(defaultPreferredClass);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<TrainAvailability[]>([]);
  const [sheetTrainNo, setSheetTrainNo] = useState<string | null>(null);
  const [sheetClass, setSheetClass] = useState<SeatClassCode | null>(null);

  const serviceDate = useMemo(
    () => getIstDateString(journey.trainB.scheduledDepartureUtc),
    [journey.trainB.scheduledDepartureUtc],
  );

  const loadAvailability = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      try {
        const candidates = getCandidateMockTrains(serviceDate);
        const results = await Promise.all(
          candidates.map((tNo) =>
            getAvailability(tNo, serviceDate, journey.interchangeCode, journey.trainB.toCode, {
              forceRefresh,
            }),
          ),
        );
        setItems(results.filter((x): x is TrainAvailability => Boolean(x)));
      } finally {
        setLoading(false);
      }
    },
    [serviceDate, journey.interchangeCode, journey.trainB.toCode],
  );

  useEffect(() => {
    if (!active) return;
    loadAvailability(false);
  }, [active, loadAvailability]);

  const ranked = useMemo<RankedBackupTrain[]>(
    () => rankBackupTrains(items, preferredClass, passengers).slice(0, 3),
    [items, preferredClass, passengers],
  );

  const alertCopy = useMemo(() => buildBackupAlertCopy(ranked), [ranked]);

  if (!active) return null;

  const oldestFetched = items[0]?.fetchedAt;
  const staleMin = oldestFetched ? getMinutesSinceFetch(oldestFetched) : 0;
  const anyStale = items.some((x) => x.stale) || staleMin >= 5;
  const sheetTrain = ranked.find((r) => r.availability.trainNo === sheetTrainNo) ?? null;
  const sheetNext =
    sheetTrain && ranked.length > 1
      ? (ranked.find((r) => r.availability.trainNo !== sheetTrain.availability.trainNo) ?? null)
      : null;

  return (
    <section
      id="backup-seat-finder"
      className="mt-3 rounded-2xl border p-3.5 shadow-lg"
      style={{
        background: 'var(--board-bg, #0e1b2c)',
        color: 'var(--board-ink, #f4ebd0)',
        borderColor: 'rgba(255,255,255,0.16)',
      }}
      aria-label="Backup seat finder"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3
            className="m-0 text-base font-bold tracking-wider text-white"
            style={{ fontFamily: "'Barlow Condensed', sans-serif" }}
          >
            BACKUP SEAT FINDER · CLASS-WISE
          </h3>
          <div className="font-mono text-[10px] opacity-75">
            {getAvailabilitySourceMode().toUpperCase()} · Subject to change · {journey.interchangeCode} → {journey.trainB.toCode}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Preferred class"
            value={preferredClass}
            onChange={(e) => setPreferredClass(e.target.value as SeatClassCode)}
            className="rounded-lg border border-white/25 bg-black/30 px-2 py-1 font-mono text-[11px] text-white"
          >
            {PREF_CLASSES.map((c) => (
              <option key={c} value={c} className="text-black">
                Pref: {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Passenger count"
            value={passengers}
            onChange={(e) => setPassengers(Number(e.target.value))}
            className="rounded-lg border border-white/25 bg-black/30 px-2 py-1 font-mono text-[11px] text-white"
          >
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n} className="text-black">
                {n} pax
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => loadAvailability(true)}
            disabled={loading}
            className="rounded-lg border border-white/25 bg-white/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-white hover:bg-white/20 disabled:opacity-50"
          >
            {loading ? 'Checking…' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Alert copy preview (new message type) */}
      <div
        className="mb-3 rounded-lg border px-2.5 py-1.5 text-xs"
        style={{
          borderColor:
            alertCopy.kind === 'seats'
              ? 'rgba(34,197,94,0.45)'
              : alertCopy.kind === 'rac_wl_only'
                ? 'rgba(245,158,11,0.5)'
                : 'rgba(239,68,68,0.5)',
          background: 'rgba(255,255,255,0.06)',
        }}
      >
        {alertCopy.text}
      </div>

      {/* Stale indicator */}
      {anyStale && !loading && (
        <div className="mb-2 font-mono text-[10px] text-[#FDE68A]">
          Last checked {staleMin} min ago · Tap Refresh for latest availability.
        </div>
      )}

      {/* Loading skeleton chips */}
      {loading && items.length === 0 ? (
        <div className="space-y-2">
          <div className="font-mono text-xs opacity-80">Checking seats...</div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {[1, 2, 3, 4].map((k) => (
              <div
                key={k}
                className="h-12 w-20 shrink-0 animate-pulse rounded-lg bg-white/10"
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {ranked.map((r) => (
            <div
              key={r.availability.trainNo}
              className="rounded-xl border p-3"
              style={{
                borderColor: r.isBestBackup ? '#22C55E' : 'rgba(255,255,255,0.16)',
                background: 'rgba(255,255,255,0.04)',
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-bold text-white">
                    <span>{r.availability.trainNo}</span>
                    <span>{r.availability.name}</span>
                    {r.isBestBackup && (
                      <span className="rounded-full bg-[#1F9D63] px-2 py-0.5 text-[9px] text-white">
                        Best backup
                      </span>
                    )}
                    {r.availability.chartPrepared && (
                      <span className="rounded bg-[#E8A317] px-1.5 py-0.5 text-[9px] text-[#1b1400]">
                        Chart prepared
                      </span>
                    )}
                  </div>
                  {r.preferredClassFull && r.suggestedClass && (
                    <div className="mt-0.5 text-[10px] text-[#FDE68A]">
                      {preferredClass} full — nearest option: <b>{r.suggestedClass}</b>
                    </div>
                  )}
                </div>

                <div className="text-right font-mono text-[11px] tabular opacity-90">
                  <div>
                    {r.availability.dep} → {r.availability.arr}
                  </div>
                  <div className="text-[10px] opacity-75">
                    +{r.availability.delayVsPlanMin}m vs plan
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
                {r.rankedClasses.map((opt, idx) => (
                  <ClassChip
                    key={opt.cls}
                    option={opt}
                    index={idx}
                    onSelect={() => {
                      setSheetTrainNo(r.availability.trainNo);
                      setSheetClass(opt.cls);
                      loadAvailability(true); // re-check on tap per requirement
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <BackupSheet
        train={sheetTrain}
        nextTrain={sheetNext}
        selectedClass={sheetClass}
        onClose={() => setSheetTrainNo(null)}
        onRecheck={() => loadAvailability(true)}
        checking={loading}
      />
    </section>
  );
}
