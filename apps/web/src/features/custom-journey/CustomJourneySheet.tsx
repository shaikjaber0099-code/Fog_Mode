import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { DEMO_JOURNEY_ID } from '@fog-mode/shared';
import { useFogMode } from '../../context/FogModeContext';
import type { SeatClassCode } from '../backup-seat-finder/types';
import {
  buildEstimatedOption,
  CUSTOM_STATIONS_MAP,
  getAllCustomStations,
  journeyProvider,
} from './journeyProvider';
import { buildSavedTripFromCustom, journeyStore } from './journeyStore';
import type { CustomStationEntry, TrainBetweenOption } from './types';

const CLASSES: SeatClassCode[] = ['SL', '3A', '3E', '2A', '1A', 'CC', 'EC', '2S'];

function hhmmToMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function StationSearchSelect({
  label,
  value,
  onChange,
  stations,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (code: string) => void;
  stations: CustomStationEntry[];
  disabled?: boolean;
}) {
  const selected = CUSTOM_STATIONS_MAP.get(value);
  const [query, setQuery] = useState(selected ? `${selected.name} (${selected.code})` : value);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const st = CUSTOM_STATIONS_MAP.get(value);
    setQuery(st ? `${st.name} (${st.code})` : value);
  }, [value]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return stations.slice(0, 12);
    return stations
      .filter(
        (s) =>
          s.code.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          `${s.name} (${s.code})`.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [query, stations]);

  return (
    <div className="relative">
      <label className="block text-[11px] font-semibold" style={{ color: 'var(--mute)' }}>
        {label}
        <input
          type="text"
          disabled={disabled}
          value={query}
          onFocus={() => {
            if (!disabled) {
              setQuery('');
              setOpen(true);
            }
          }}
          onBlur={() => {
            window.setTimeout(() => {
              setOpen(false);
              const st = CUSTOM_STATIONS_MAP.get(value);
              setQuery(st ? `${st.name} (${st.code})` : value);
            }, 160);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            const codeMatch = e.target.value.trim().toUpperCase();
            if (CUSTOM_STATIONS_MAP.has(codeMatch)) {
              onChange(codeMatch);
            }
          }}
          placeholder="Type station name or code..."
          className="fm-input mt-1 py-1.5 text-xs disabled:opacity-65"
        />
      </label>

      {open && !disabled && matches.length > 0 && (
        <ul
          role="listbox"
          className="absolute inset-x-0 top-full z-30 m-0 mt-1 max-h-48 list-none overflow-y-auto rounded-xl border p-1 shadow-2xl"
          style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
        >
          {matches.map((s) => (
            <li key={s.code}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(s.code);
                  setQuery(`${s.name} (${s.code})`);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:opacity-80"
                style={{ color: 'var(--ink)' }}
              >
                <span>{s.name}</span>
                <span className="font-mono font-bold" style={{ color: 'var(--info)' }}>
                  {s.code}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CustomJourneySheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { addTrip, selectTrip, trips, toast } = useFogMode();
  const stations = useMemo(() => getAllCustomStations(), []);
  const saved = journeyStore.getCustom();

  const [fromCode, setFromCode] = useState(saved?.fromCode ?? 'SC');
  const [changeCode, setChangeCode] = useState(saved?.changeCode ?? 'NGP');
  const [toCode, setToCode] = useState(saved?.toCode ?? 'NDLS');
  const [date, setDate] = useState(saved?.date ?? '2026-12-19');
  const [preferredClass, setPreferredClass] = useState<SeatClassCode>(saved?.preferredClass ?? '3A');
  const [passengers, setPassengers] = useState<number>(saved?.passengers ?? 1);

  const [trainsA, setTrainsA] = useState<TrainBetweenOption[]>([]);
  const [trainsB, setTrainsB] = useState<TrainBetweenOption[]>([]);
  const [selectedANo, setSelectedANo] = useState(saved?.trainANo ?? '');
  const [selectedBNo, setSelectedBNo] = useState(saved?.trainBNo ?? '');
  const [usingEstimatedA, setUsingEstimatedA] = useState(false);
  const [usingEstimatedB, setUsingEstimatedB] = useState(false);

  // Fetch Leg A trains whenever From / Change / Date changes
  useEffect(() => {
    if (!open || fromCode === changeCode) return;
    let cancelled = false;
    journeyProvider.getTrainsBetween(fromCode, changeCode, date).then((list) => {
      if (cancelled) return;
      if (list.length > 0) {
        setTrainsA(list);
        setUsingEstimatedA(false);
        setSelectedANo((prev) => (list.some((t) => t.trainNo === prev) ? prev : list[0].trainNo));
      } else {
        const est = buildEstimatedOption(fromCode, changeCode, '12:20');
        setTrainsA([est]);
        setUsingEstimatedA(true);
        setSelectedANo(est.trainNo);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, fromCode, changeCode, date]);

  // Fetch Leg B trains whenever Change / To / Date changes
  useEffect(() => {
    if (!open || changeCode === toCode) return;
    let cancelled = false;
    journeyProvider.getTrainsBetween(changeCode, toCode, date).then((list) => {
      if (cancelled) return;
      if (list.length > 0) {
        setTrainsB(list);
        setUsingEstimatedB(false);
        setSelectedBNo((prev) => (list.some((t) => t.trainNo === prev) ? prev : list[0].trainNo));
      } else {
        const est = buildEstimatedOption(changeCode, toCode, '18:45');
        setTrainsB([est]);
        setUsingEstimatedB(true);
        setSelectedBNo(est.trainNo);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, changeCode, toCode, date]);

  const trainA = trainsA.find((t) => t.trainNo === selectedANo) ?? trainsA[0] ?? null;
  const trainB = trainsB.find((t) => t.trainNo === selectedBNo) ?? trainsB[0] ?? null;

  // Validation
  const stationsValid =
    CUSTOM_STATIONS_MAP.has(fromCode) &&
    CUSTOM_STATIONS_MAP.has(changeCode) &&
    CUSTOM_STATIONS_MAP.has(toCode);
  const allDistinct =
    fromCode !== changeCode && changeCode !== toCode && fromCode !== toCode;

  const timingWarning = useMemo(() => {
    if (!trainA || !trainB) return null;
    const arrM = hhmmToMin(trainA.arr);
    const depM = hhmmToMin(trainB.dep);
    if (depM <= arrM) {
      return `Train B (${trainB.dep}) departs before Train A is due (${trainA.arr}) — assumes next-day departure or tight overnight transfer.`;
    }
    if (depM - arrM < 12) {
      return `Only ${depM - arrM}m scheduled between Train A arrival and Train B departure (minimum recommended transfer: 12–20m).`;
    }
    return null;
  }, [trainA, trainB]);

  function handleStartMonitoring() {
    if (!stationsValid || !allDistinct || !trainA || !trainB) return;

    const cfg = {
      id: `custom-${fromCode}-${changeCode}-${toCode}-${trainA.trainNo}`,
      fromCode,
      changeCode,
      toCode,
      trainANo: trainA.trainNo,
      trainAName: trainA.name,
      trainADep: trainA.dep,
      trainAArr: trainA.arr,
      trainBNo: trainB.trainNo,
      trainBName: trainB.name,
      trainBDep: trainB.dep,
      trainBArr: trainB.arr,
      date,
      preferredClass,
      passengers,
      estimatedTimings: usingEstimatedA || usingEstimatedB,
      label: `${fromCode} → ${changeCode} → ${toCode} (${trainA.trainNo} → ${trainB.trainNo})`,
    };

    journeyStore.saveCustom(cfg);
    const savedTrip = buildSavedTripFromCustom(cfg);
    addTrip(savedTrip);
    onClose();
  }

  function handleResetDefault() {
    journeyStore.clearCustom();
    const hero = trips.find((t) => t.journey.id === DEMO_JOURNEY_ID);
    if (hero) {
      selectTrip(hero.journey.id);
    }
    toast('Reset to default journey: SC → BZA → MAS (12728 → 12622)');
    onClose();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[85] flex items-end justify-center bg-black/55 p-3 sm:items-center"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Custom journey builder"
        >
          <motion.div
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ duration: 0.24 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-[620px] overflow-y-auto rounded-2xl border p-4 shadow-2xl"
            style={{
              background: 'var(--card)',
              color: 'var(--ink)',
              borderColor: 'var(--line)',
            }}
          >
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <h2 className="fm-heading mb-0 text-lg">CUSTOM JOURNEY</h2>
                <div className="text-[11px]" style={{ color: 'var(--mute)' }}>
                  Pick any two legs across {stations.length} Indian junctions · Default transfer window: 12–20 min
                </div>
              </div>
              <button type="button" onClick={onClose} className="fm-btn px-2.5 py-1 text-xs">
                Close
              </button>
            </div>

            {/* Leg A */}
            <div className="rounded-xl border p-3" style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold" style={{ color: 'var(--info)' }}>
                  LEG A (FIRST TRAIN)
                </span>
                {usingEstimatedA && (
                  <span className="rounded bg-[#E8A317] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#1b1400]">
                    Using estimated timings
                  </span>
                )}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <StationSearchSelect label="From station" value={fromCode} onChange={setFromCode} stations={stations} />
                <StationSearchSelect label="Change station" value={changeCode} onChange={setChangeCode} stations={stations} />
              </div>
              <label className="mt-2.5 block text-[11px] font-semibold" style={{ color: 'var(--mute)' }}>
                Train A ({fromCode} → {changeCode})
                <select
                  value={selectedANo}
                  onChange={(e) => setSelectedANo(e.target.value)}
                  className="fm-input mt-1 py-1.5 text-xs"
                >
                  {trainsA.map((t) => (
                    <option key={t.trainNo} value={t.trainNo}>
                      {t.trainNo} · {t.name} ({t.dep} → {t.arr}){t.estimated ? ' [Est]' : ''}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Leg B */}
            <div className="mt-2.5 rounded-xl border p-3" style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold" style={{ color: 'var(--info)' }}>
                  LEG B (CONNECTING TRAIN)
                </span>
                {usingEstimatedB && (
                  <span className="rounded bg-[#E8A317] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#1b1400]">
                    Using estimated timings
                  </span>
                )}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <StationSearchSelect label="Change station (locked)" value={changeCode} onChange={() => {}} stations={stations} disabled />
                <StationSearchSelect label="To station" value={toCode} onChange={setToCode} stations={stations} />
              </div>
              <label className="mt-2.5 block text-[11px] font-semibold" style={{ color: 'var(--mute)' }}>
                Train B ({changeCode} → {toCode})
                <select
                  value={selectedBNo}
                  onChange={(e) => setSelectedBNo(e.target.value)}
                  className="fm-input mt-1 py-1.5 text-xs"
                >
                  {trainsB.map((t) => (
                    <option key={t.trainNo} value={t.trainNo}>
                      {t.trainNo} · {t.name} ({t.dep} → {t.arr}){t.estimated ? ' [Est]' : ''}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Date, Class & Passengers */}
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
              <label className="text-[11px] font-semibold" style={{ color: 'var(--mute)' }}>
                Journey date
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="fm-input mt-1 py-1.5 text-xs"
                />
              </label>
              <label className="text-[11px] font-semibold" style={{ color: 'var(--mute)' }}>
                Preferred class
                <select
                  value={preferredClass}
                  onChange={(e) => setPreferredClass(e.target.value as SeatClassCode)}
                  className="fm-input mt-1 py-1.5 text-xs"
                >
                  {CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[11px] font-semibold" style={{ color: 'var(--mute)' }}>
                Passengers
                <select
                  value={passengers}
                  onChange={(e) => setPassengers(Number(e.target.value))}
                  className="fm-input mt-1 py-1.5 text-xs"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} pax
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Validation errors / warnings */}
            {!stationsValid && (
              <div className="mt-2.5 rounded-lg border px-2.5 py-2 text-xs" style={{ borderColor: 'var(--crit)', color: 'var(--crit)' }}>
                All three stations must be valid stations from the list.
              </div>
            )}
            {!allDistinct && (
              <div className="mt-2.5 rounded-lg border px-2.5 py-2 text-xs" style={{ borderColor: 'var(--crit)', color: 'var(--crit)' }}>
                From, Change, and To stations must all be different.
              </div>
            )}
            {timingWarning && (
              <div className="mt-2.5 rounded-lg border px-2.5 py-2 text-xs" style={{ borderColor: 'var(--risk)', color: 'var(--ink)', background: 'rgba(232,163,23,0.14)' }}>
                {timingWarning}
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!stationsValid || !allDistinct || !trainA || !trainB}
                onClick={handleStartMonitoring}
                className="fm-btn go flex-1 py-2 text-xs disabled:opacity-45"
              >
                Start monitoring
              </button>
              <button
                type="button"
                onClick={handleResetDefault}
                className="fm-btn py-2 text-xs"
              >
                Reset to default (SC → BZA → MAS)
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
