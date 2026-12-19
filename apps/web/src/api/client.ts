import type {
  AlertRecord,
  AlternativeTrain,
  Journey,
  JourneyAlertsPayload,
  JourneyHistoryPayload,
  JourneyStatusPayload,
  ScheduledTrainOption,
  SimScenarioId,
  SimSpeed,
  SimulationScenarioMeta,
  Station,
  WalkingPace,
  AlertChannel,
} from '@fog-mode/shared';

const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ?? '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`API ${res.status}: ${errText}`);
  }
  return res.json() as Promise<T>;
}

export interface SearchTrainResult extends ScheduledTrainOption {
  scheduledDepartureUtc: string;
  scheduledArrivalUtc: string;
  simulated: boolean;
}

export interface LiveTrainData {
  trainNumber: string;
  trainName: string | null;
  stationCode: string;
  originCode: string | null;
  originName: string | null;
  destinationCode: string | null;
  runningToday: boolean;
  startTime: string | null;
  waitMinutes: number | null;
  scheduledArrival: string | null;
  scheduledDeparture: string | null;
  estimatedArrival: string | null;
  estimatedDeparture: string | null;
  delayMinutes: number | null;
  platform: string | null;
  currentStationName: string | null;
  progressRatio: number | null;
  lastUpdatedUtc: string;
  source: 'railradar';
  cached: boolean;
}

export const api = {
  health: () => request<{ ok: boolean; mode: string; simulated: boolean }>('/health'),

  getLiveTrain: (trainNumber: string, stationCode?: string, date?: string) => {
    const qs = new URLSearchParams();
    if (stationCode) qs.set('station', stationCode);
    if (date) qs.set('date', date);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<LiveTrainData>(`/train/${encodeURIComponent(trainNumber)}${suffix}`);
  },

  getStations: () => request<{ stations: Station[]; simulated: boolean }>('/stations'),

  searchTrains: (from: string, to: string, date: string) =>
    request<{ trains: SearchTrainResult[]; simulated: boolean }>(
      `/trains/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${encodeURIComponent(date)}`,
    ),

  getScenarios: () =>
    request<{ scenarios: SimulationScenarioMeta[]; simulated: boolean }>('/sim/scenarios'),

  listJourneys: () => request<{ journeys: Journey[]; simulated: boolean }>('/journeys'),

  createJourney: (payload: {
    trainA: Journey['trainA'];
    trainB: Journey['trainB'];
    interchangeCode: string;
    preferences: { pace: WalkingPace; needsStepFree: boolean; alertChannel: AlertChannel; email?: string };
  }) =>
    request<{ journey: Journey; simulated: boolean }>('/journeys', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  patchJourney: (
    id: string,
    payload: {
      preferences?: Partial<Journey['preferences']>;
      active?: boolean;
    },
  ) =>
    request<{ journey: Journey; simulated: boolean }>(`/journeys/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteJourney: (id: string) =>
    request<{ deleted: boolean }>(`/journeys/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getStatus: (id: string) =>
    request<JourneyStatusPayload>(`/journeys/${encodeURIComponent(id)}/status`),

  getHistory: (id: string) =>
    request<JourneyHistoryPayload>(`/journeys/${encodeURIComponent(id)}/history`),

  getAlternatives: (id: string) =>
    request<{
      journeyId: string;
      alternatives: AlternativeTrain[];
      simulated: boolean;
      disclaimer: string;
    }>(`/journeys/${encodeURIComponent(id)}/alternatives`),

  getAlerts: (id: string) =>
    request<JourneyAlertsPayload>(`/journeys/${encodeURIComponent(id)}/alerts`),

  markAlertRead: (alertId: string) =>
    request<{ alert: AlertRecord }>(`/alerts/${encodeURIComponent(alertId)}/read`, {
      method: 'POST',
    }),

  setScenario: (journeyId: string, scenario: SimScenarioId, speed?: SimSpeed) =>
    request<JourneyStatusPayload>('/sim/scenario', {
      method: 'POST',
      body: JSON.stringify({ journeyId, scenario, speed, resetElapsed: true }),
    }),

  injectSim: (payload: {
    journeyId: string;
    manualDelayMinutes?: number | null;
    staleFeed?: boolean;
    missingPlatform?: boolean;
    platformChanged?: boolean;
    providerOutage?: boolean;
    conflict?: boolean;
    speed?: SimSpeed;
    advanceMinutes?: number;
  }) =>
    request<JourneyStatusPayload>('/sim/inject', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
