import stationsJson from './stations.json';
import trainsJson from './trains.json';
import type {
  CustomStationEntry,
  CustomTrainEntry,
  JourneyProvider,
  TrainBetweenOption,
} from './types';

const STATIONS = stationsJson as CustomStationEntry[];
const TRAINS = trainsJson as CustomTrainEntry[];

export const CUSTOM_STATIONS_MAP = new Map<string, CustomStationEntry>(
  STATIONS.map((s) => [s.code, s]),
);

function readJourneySourceMode(): 'mock' | 'api' {
  const procEnv =
    typeof globalThis !== 'undefined'
      ? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
      : undefined;
  const metaEnv = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
  const raw =
    procEnv?.JOURNEY_SOURCE ??
    metaEnv.JOURNEY_SOURCE ??
    metaEnv.VITE_JOURNEY_SOURCE ??
    'mock';
  return raw.toLowerCase() === 'api' ? 'api' : 'mock';
}

function weekdayLabel(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return 'Sat';
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] ?? 'Sat';
}

function hhmmToMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return ((h || 0) * 60 + (m || 0)) % 1440;
}

function minToHhmm(totalMin: number): string {
  const m = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function haversineKm(a: CustomStationEntry, b: CustomStationEntry): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export function buildEstimatedOption(
  fromCode: string,
  toCode: string,
  depOverride = '12:00',
  trainNoOverride?: string,
  nameOverride?: string,
): TrainBetweenOption {
  const a = CUSTOM_STATIONS_MAP.get(fromCode);
  const b = CUSTOM_STATIONS_MAP.get(toCode);
  const distKm = a && b ? Math.max(40, Math.round(haversineKm(a, b) * 1.25)) : 280;
  const runMin = Math.max(45, Math.round((distKm / 62) * 60));
  const depMin = hhmmToMin(depOverride);
  const arrTotal = depMin + runMin;

  return {
    trainNo: trainNoOverride ?? `EST-${fromCode}${toCode}`.slice(0, 10),
    name: nameOverride ?? `${fromCode}–${toCode} Express (Estimated)`,
    fromCode,
    toCode,
    dep: minToHhmm(depMin),
    arr: minToHhmm(arrTotal),
    dayShift: Math.floor(arrTotal / 1440),
    estimated: true,
  };
}

export function getMockTrainsBetween(
  fromCode: string,
  toCode: string,
  date: string,
): TrainBetweenOption[] {
  if (!fromCode || !toCode || fromCode === toCode) return [];
  const day = weekdayLabel(date);

  const matches: TrainBetweenOption[] = [];
  for (const train of TRAINS) {
    if (train.daysOfRun && !train.daysOfRun.includes(day)) continue;
    const fi = train.stops.findIndex((s) => s.code === fromCode);
    const ti = train.stops.findIndex((s) => s.code === toCode);
    if (fi >= 0 && ti > fi) {
      const fromStop = train.stops[fi];
      const toStop = train.stops[ti];
      const depM = hhmmToMin(fromStop.dep);
      const arrM = hhmmToMin(toStop.arr);
      const shift =
        (toStop.dayOffset ?? 0) - (fromStop.dayOffset ?? 0) || (arrM < depM ? 1 : 0);
      matches.push({
        trainNo: train.trainNo,
        name: train.name,
        fromCode,
        toCode,
        dep: fromStop.dep,
        arr: toStop.arr,
        dayShift: Math.max(0, shift),
        estimated: false,
      });
    }
  }

  return matches.sort((a, b) => hhmmToMin(a.dep) - hhmmToMin(b.dep));
}

export const journeyProvider: JourneyProvider = {
  get mode() {
    return readJourneySourceMode();
  },
  async getTrainsBetween(fromCode, toCode, date) {
    if (readJourneySourceMode() === 'api') {
      try {
        const qs = new URLSearchParams({ from: fromCode, to: toCode, date });
        const res = await fetch(`/api/trains/search?${qs.toString()}`);
        if (res.ok) {
          const body = (await res.json()) as { trains?: TrainBetweenOption[] };
          if (Array.isArray(body.trains) && body.trains.length > 0) {
            return body.trains;
          }
        }
      } catch {
        // Fall back to mock catalog cleanly
      }
    }
    return getMockTrainsBetween(fromCode, toCode, date);
  },
};

export function getAllCustomStations(): CustomStationEntry[] {
  return STATIONS;
}

export function getCustomStationCoords(code: string): {
  code: string;
  name: string;
  coords: { lat: number; lng: number };
} | null {
  const st = CUSTOM_STATIONS_MAP.get(code);
  if (!st) return null;
  return {
    code: st.code,
    name: st.name,
    coords: { lat: st.lat, lng: st.lng },
  };
}
