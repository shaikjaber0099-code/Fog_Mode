import mockData from './mockAvailability.json';
import type { SeatClassCode, TrainAvailability } from './types';

const CACHE_KEY = 'bsf_cache_v1';
const CACHE_TTL_MS = 7 * 60 * 1000; // 7 minutes TTL (within 5–10 min requirement)
const API_TIMEOUT_MS = 6000;

interface CacheEntry {
  data: TrainAvailability;
  storedAtMs: number;
}

const memoryCache = new Map<string, CacheEntry>();

function readSourceMode(): 'mock' | 'api' {
  const procEnv =
    typeof globalThis !== 'undefined'
      ? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
      : undefined;
  const metaEnv = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
  const raw =
    procEnv?.AVAILABILITY_SOURCE ??
    metaEnv.AVAILABILITY_SOURCE ??
    metaEnv.VITE_AVAILABILITY_SOURCE ??
    'mock';
  return raw.toLowerCase() === 'api' ? 'api' : 'mock';
}

function cacheKey(trainNo: string, date: string, fromStn: string, toStn: string): string {
  return `${trainNo}|${date}|${fromStn}|${toStn}`;
}

function loadPersistentCache(): Record<string, CacheEntry> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, CacheEntry>;
  } catch {
    return {};
  }
}

function writeCache(key: string, entry: CacheEntry): void {
  memoryCache.set(key, entry);
  try {
    const store = loadPersistentCache();
    store[key] = entry;
    localStorage.setItem(CACHE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors
  }
}

function readCache(key: string): CacheEntry | null {
  const hit = memoryCache.get(key);
  if (hit) return hit;
  const store = loadPersistentCache();
  const disk = store[key] ?? null;
  if (disk) memoryCache.set(key, disk);
  return disk;
}

function weekdayLabel(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return 'Sat';
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] ?? 'Sat';
}

function applyChartPreparedRule(item: TrainAvailability): TrainAvailability {
  if (!item.chartPrepared) return item;
  const adjusted: TrainAvailability['classes'] = {};
  for (const [cls, info] of Object.entries(item.classes)) {
    if (!info) continue;
    const key = cls as SeatClassCode;
    // Chart prepared: reserved classes show only RAC / WL / REGRET; GN remains unreserved fallback
    if (key !== 'GN' && info.status === 'AVAILABLE') {
      adjusted[key] = { status: 'REGRET', seats: 0, wlPos: null, confirmChance: 'none' };
    } else {
      adjusted[key] = info;
    }
  }
  return { ...item, classes: adjusted };
}

function getMockEntry(trainNo: string): TrainAvailability | null {
  const row = mockData.trains.find((t) => t.trainNo === trainNo);
  if (!row) return null;
  const base: TrainAvailability = {
    trainNo: row.trainNo,
    name: row.name,
    dep: row.dep,
    arr: row.arr,
    delayVsPlanMin: row.delayVsPlanMin,
    classes: row.classes as TrainAvailability['classes'],
    fetchedAt: new Date().toISOString(),
    source: 'mock',
    runningDays: row.runningDays,
    chartPrepared: Boolean(row.chartPrepared),
  };
  return applyChartPreparedRule(base);
}

async function fetchFromApi(
  trainNo: string,
  date: string,
  fromStn: string,
  toStn: string,
): Promise<TrainAvailability> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), API_TIMEOUT_MS);
  try {
    const qs = new URLSearchParams({ trainNo, date, fromStn, toStn });
    const res = await fetch(`/api/availability?${qs.toString()}`, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`Availability API ${res.status}`);
    const data = (await res.json()) as TrainAvailability;
    return applyChartPreparedRule({
      ...data,
      fetchedAt: data.fetchedAt ?? new Date().toISOString(),
      source: 'api',
    });
  } finally {
    clearTimeout(timer);
  }
}

export function getCandidateMockTrains(date: string): string[] {
  const day = weekdayLabel(date);
  return mockData.trains
    .filter((t) => !t.runningDays || t.runningDays.includes(day))
    .map((t) => t.trainNo);
}

/**
 * Swappable availability fetcher (AVAILABILITY_SOURCE=mock|api).
 * Uses a 7-minute cache and always falls back to stale cache instead of failing blank.
 */
export async function getAvailability(
  trainNo: string,
  date: string,
  fromStn: string,
  toStn: string,
  options?: { forceRefresh?: boolean },
): Promise<TrainAvailability | null> {
  const key = cacheKey(trainNo, date, fromStn, toStn);
  const cached = readCache(key);
  const now = Date.now();
  const isFresh = cached && now - cached.storedAtMs < CACHE_TTL_MS;

  if (isFresh && !options?.forceRefresh) {
    return cached.data;
  }

  const mode = readSourceMode();
  if (mode === 'mock') {
    const entry = getMockEntry(trainNo);
    if (!entry) return cached ? { ...cached.data, stale: true } : null;
    // Skip trains that do not run on this date
    const day = weekdayLabel(date);
    if (entry.runningDays && !entry.runningDays.includes(day)) return null;
    // Simulate quick async lookup for ticker UX
    await new Promise((r) => setTimeout(r, 180));
    writeCache(key, { data: entry, storedAtMs: now });
    return entry;
  }

  try {
    const fresh = await fetchFromApi(trainNo, date, fromStn, toStn);
    writeCache(key, { data: fresh, storedAtMs: now });
    return fresh;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Availability request failed';
    if (cached) {
      return { ...cached.data, stale: true, errorNote: msg };
    }
    const fallbackMock = getMockEntry(trainNo);
    if (fallbackMock) {
      return { ...fallbackMock, stale: true, errorNote: `${msg} (showing cached fallback)` };
    }
    return null;
  }
}

export function getMinutesSinceFetch(iso: string): number {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 0;
  return Math.max(0, Math.floor((Date.now() - ms) / 60000));
}

export function getAvailabilitySourceMode(): 'mock' | 'api' {
  return readSourceMode();
}
