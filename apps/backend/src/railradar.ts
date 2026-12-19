/**
 * Server-side RailRadar API proxy (https://api.railradar.in/v1).
 * Reads RAILRADAR_API_KEY exclusively from server environment variables —
 * the key is NEVER exposed to browser clients.
 */

export interface NormalizedLiveTrainResponse {
  trainNumber: string;
  trainName: string | null;
  stationCode: string;
  originCode: string | null;
  originName: string | null;
  destinationCode: string | null;
  runningToday: boolean;
  startTime: string | null; // Scheduled departure from origin (HH:mm)
  waitMinutes: number | null; // Halt duration at station (departure - arrival)
  scheduledArrival: string | null; // HH:mm at requested station
  scheduledDeparture: string | null; // HH:mm at requested station
  estimatedArrival: string | null; // HH:mm (scheduled + delay)
  estimatedDeparture: string | null; // HH:mm (scheduled + delay)
  delayMinutes: number | null;
  platform: string | null;
  currentStationName: string | null;
  progressRatio: number | null;
  lastUpdatedUtc: string;
  source: 'railradar';
  cached: boolean;
}

interface CacheEntry {
  data: NormalizedLiveTrainResponse;
  storedAtMs: number;
}

const RAILRADAR_BASE = 'https://api.railradar.in/v1';
const CACHE_TTL_MS = 60_000;
const cache = new Map<string, CacheEntry>();

function toHHMM(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const match = raw.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

function hhmmToMinutes(hhmm: string | null): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function addMinutesToHHMM(hhmm: string | null, delta: number | null): string | null {
  const base = hhmmToMinutes(hhmm);
  if (base === null || delta === null || !Number.isFinite(delta)) return null;
  const total = (((base + Math.round(delta)) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function unwrapPayload(json: unknown): Record<string, unknown> {
  if (!json || typeof json !== 'object') return {};
  const obj = json as Record<string, unknown>;
  if (obj.data && typeof obj.data === 'object') return obj.data as Record<string, unknown>;
  return obj;
}

function pickNumber(obj: Record<string, unknown> | null, keys: string[]): number | null {
  if (!obj) return null;
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  }
  return null;
}

function pickString(obj: Record<string, unknown> | null, keys: string[]): string | null {
  if (!obj) return null;
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return null;
}

function getStopStation(stop: Record<string, unknown>): { code: string | null; name: string | null } {
  const nested =
    stop.station && typeof stop.station === 'object'
      ? (stop.station as Record<string, unknown>)
      : null;
  return {
    code:
      pickString(nested, ['code', 'stationCode']) ??
      pickString(stop, ['stationCode', 'code', 'station_code', 'stnCode']),
    name:
      pickString(nested, ['name', 'stationName']) ??
      pickString(stop, ['stationName', 'name', 'station_name']),
  };
}

export async function fetchRailRadarTrain(params: {
  trainNumber: string;
  stationCode?: string;
  date?: string;
}): Promise<
  { ok: true; data: NormalizedLiveTrainResponse } | { ok: false; statusCode: number; error: string }
> {
  const trainNo = params.trainNumber.replace(/\D/g, '') || params.trainNumber.trim();
  const stationCode = (params.stationCode ?? 'BZA').toUpperCase();
  const cacheKey = `${trainNo}|${stationCode}|${params.date ?? 'today'}`;

  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.storedAtMs < CACHE_TTL_MS) {
    return { ok: true, data: { ...cached.data, cached: true } };
  }

  const apiKey = process.env.RAILRADAR_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      statusCode: 503,
      error: 'RAILRADAR_API_KEY is not configured on the backend server.',
    };
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    Accept: 'application/json',
  };

  const liveUrl = `${RAILRADAR_BASE}/trains/${encodeURIComponent(trainNo)}/live${
    params.date ? `?date=${encodeURIComponent(params.date)}` : ''
  }`;
  const scheduleUrl = `${RAILRADAR_BASE}/trains/${encodeURIComponent(trainNo)}?haltsOnly=true`;

  try {
    const [liveRes, schedRes] = await Promise.all([
      fetch(liveUrl, { headers, signal: AbortSignal.timeout(10_000) }),
      fetch(scheduleUrl, { headers, signal: AbortSignal.timeout(10_000) }),
    ]);

    if (liveRes.status === 429 || schedRes.status === 429) {
      return { ok: false, statusCode: 429, error: 'RailRadar API rate limit reached.' };
    }
    if (
      liveRes.status === 401 ||
      liveRes.status === 403 ||
      schedRes.status === 401 ||
      schedRes.status === 403
    ) {
      return {
        ok: false,
        statusCode: 502,
        error: 'RailRadar API key rejected (check RAILRADAR_API_KEY).',
      };
    }
    if (!liveRes.ok && !schedRes.ok) {
      return {
        ok: false,
        statusCode: liveRes.status === 404 ? 404 : 502,
        error:
          liveRes.status === 404
            ? `Train ${trainNo} not found or not running today.`
            : `RailRadar upstream error (${liveRes.status}).`,
      };
    }

    const liveJson = liveRes.ok ? unwrapPayload(await liveRes.json()) : {};
    const schedJson = schedRes.ok ? unwrapPayload(await schedRes.json()) : {};

    const trainMeta =
      (schedJson.train && typeof schedJson.train === 'object'
        ? (schedJson.train as Record<string, unknown>)
        : null) ??
      (liveJson.train && typeof liveJson.train === 'object'
        ? (liveJson.train as Record<string, unknown>)
        : null);

    const stopsRaw =
      (Array.isArray(schedJson.route) && schedJson.route) ||
      (Array.isArray(schedJson.schedule) && schedJson.schedule) ||
      (Array.isArray(schedJson.halts) && schedJson.halts) ||
      (Array.isArray(liveJson.route) && liveJson.route) ||
      [];

    const stops = stopsRaw.filter(
      (s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'),
    );

    const origin = stops[0] ?? null;
    const dest = stops.length > 0 ? stops[stops.length - 1] : null;
    const targetStop =
      stops.find((s) => getStopStation(s).code?.toUpperCase() === stationCode) ?? null;

    const originInfo = origin ? getStopStation(origin) : { code: null, name: null };
    const destInfo = dest ? getStopStation(dest) : { code: null, name: null };

    const startTime = origin
      ? toHHMM(pickString(origin, ['departure', 'scheduledDeparture', 'departureTime', 'std']))
      : toHHMM(pickString(schedJson, ['departureTime', 'startTime']));

    const scheduledArrival = targetStop
      ? toHHMM(pickString(targetStop, ['arrival', 'scheduledArrival', 'arrivalTime', 'sta']))
      : null;

    const scheduledDeparture = targetStop
      ? toHHMM(pickString(targetStop, ['departure', 'scheduledDeparture', 'departureTime', 'std']))
      : null;

    const arrMin = hhmmToMinutes(scheduledArrival);
    const depMin = hhmmToMinutes(scheduledDeparture);
    let waitMinutes = targetStop
      ? pickNumber(targetStop, ['haltMinutes', 'halt', 'haltTime', 'stopMinutes'])
      : null;
    if (waitMinutes === null && arrMin !== null && depMin !== null) {
      let diff = depMin - arrMin;
      if (diff < 0) diff += 1440;
      waitMinutes = diff;
    }

    const currentLoc =
      liveJson.currentLocation && typeof liveJson.currentLocation === 'object'
        ? (liveJson.currentLocation as Record<string, unknown>)
        : null;

    const delayMinutes =
      pickNumber(liveJson, ['delayMinutes', 'delay', 'lateBy']) ??
      pickNumber(currentLoc, ['delayMinutes', 'delay']) ??
      (targetStop ? pickNumber(targetStop, ['delayMinutes', 'delay']) : null);

    const statusStr = pickString(liveJson, ['status'])?.toLowerCase();
    const runningToday =
      liveRes.ok &&
      (statusStr === 'running' ||
        statusStr === 'not-started' ||
        statusStr === 'completed' ||
        liveJson.isLive === true ||
        delayMinutes !== null);

    const estimatedArrival =
      toHHMM(targetStop ? pickString(targetStop, ['estimatedArrival', 'eta']) : null) ??
      addMinutesToHHMM(scheduledArrival, delayMinutes);

    const estimatedDeparture =
      toHHMM(targetStop ? pickString(targetStop, ['estimatedDeparture', 'etd']) : null) ??
      addMinutesToHHMM(scheduledDeparture, delayMinutes);

    const totalDistKm = pickNumber(trainMeta, ['distance']);
    const currDistKm = pickNumber(currentLoc, ['distanceFromOriginKm']);
    let progressRatio: number | null = null;
    if (totalDistKm && totalDistKm > 0 && currDistKm !== null) {
      progressRatio = Math.min(1, Math.max(0, currDistKm / totalDistKm));
    } else if (statusStr === 'not-started') {
      progressRatio = 0.02;
    } else if (statusStr === 'completed') {
      progressRatio = 1;
    }

    const lastUpdatedRaw = pickString(liveJson, ['lastUpdatedAt', 'lastUpdatedUtc']);
    const lastUpdatedUtc =
      lastUpdatedRaw && !Number.isNaN(Date.parse(lastUpdatedRaw))
        ? new Date(Date.parse(lastUpdatedRaw)).toISOString()
        : new Date().toISOString();

    const data: NormalizedLiveTrainResponse = {
      trainNumber: trainNo,
      trainName:
        pickString(trainMeta, ['name']) ??
        pickString(liveJson, ['trainName', 'name']) ??
        pickString(schedJson, ['trainName', 'name']),
      stationCode,
      originCode: originInfo.code,
      originName: originInfo.name,
      destinationCode: destInfo.code,
      runningToday,
      startTime,
      waitMinutes,
      scheduledArrival,
      scheduledDeparture,
      estimatedArrival,
      estimatedDeparture,
      delayMinutes,
      platform:
        pickString(targetStop, ['platform', 'expectedPlatform', 'platformNumber']) ??
        pickString(liveJson, ['platform', 'expectedPlatform']),
      currentStationName:
        pickString(currentLoc, ['stationName', 'stationCode']) ??
        pickString(liveJson, ['currentStationName', 'currentStation']),
      progressRatio,
      lastUpdatedUtc,
      source: 'railradar',
      cached: false,
    };

    cache.set(cacheKey, { data, storedAtMs: Date.now() });
    return { ok: true, data };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Network error calling RailRadar API';
    return { ok: false, statusCode: 502, error: message };
  }
}
