import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  decideAlert,
  evaluateJourneyRisk,
  getRoutePolyline,
  interpolateAlongPolyline,
  istTimeToUtc,
  rankAlternatives,
  SEED_STATIONS,
  STATION_BY_CODE,
  type AlertRecord,
  type AlternativeTrain,
  type DeliveryRecord,
  type HysteresisState,
  type Journey,
  type NormalizedTrainUpdate,
  type RiskEvaluation,
  type RiskStatus,
  type Station,
} from '@fog-mode/shared';
import { api, type LiveTrainData } from '../api/client';
import { THEME_LABEL, useTheme, type FogTheme } from '../hooks/useTheme';
import type { Locale } from '../i18n/strings';
import type { HeroScenario, HeroSpeed } from '../screens/LiveScreen';
import {
  playDistantTrainHorn,
  playStationChime,
  triggerHaptic,
  type Passenger,
  type SimulatedTicket,
} from '../utils/extras';

export type AlertChannelChoice = 'in_app' | 'email' | 'sms' | 'whatsapp';
export type LiveFetchStatus = 'loading' | 'live' | 'error';

export interface SavedTrip {
  journey: Journey;
  alertChannel: AlertChannelChoice;
  luggageExtraMinutes: number;
  knownPlatform: boolean;
  label: string;
}

export interface PastTripRecord {
  id: string;
  dateLabel: string;
  route: string;
  trains: string;
  outcome: 'made_it' | 'missed';
  delayMinutes: number;
  minutesSaved: number;
  note: string;
}

export interface FogSettings {
  language: Locale;
  units: 'km' | 'mi';
  atRiskThreshold: number;
  quietHoursStart: string;
  quietHoursEnd: string;
  textSize: 'normal' | 'large';
  fogBoost: boolean;
  reduceMotion: boolean;
  soundEnabled: boolean;
  hornEnabled: boolean;
  sceneLevel: 'off' | 'subtle' | 'full';
  alertsSnoozedUntil: number | null;
  notifPermissionAsked: boolean;
}

export interface GuidedDemoState {
  active: boolean;
  step: number;
  caption: string;
  progress: number;
}

export interface SimSnapshot {
  simMin: number;
  delayHistory: number[];
  hysteresis: HysteresisState | null;
  prevEval: RiskEvaluation | null;
  evaluation: RiskEvaluation;
  alternatives: AlternativeTrain[];
  alerts: AlertRecord[];
  deliveries: DeliveryRecord[];
  suppressedCount: number;
  prevDelay: number | null;
}

const DEFAULT_SETTINGS: FogSettings = {
  language: 'en',
  units: 'km',
  atRiskThreshold: 5,
  quietHoursStart: '23:00',
  quietHoursEnd: '06:00',
  textSize: 'normal',
  fogBoost: false,
  reduceMotion: false,
  soundEnabled: false,
  hornEnabled: false,
  sceneLevel: 'subtle',
  alertsSnoozedUntil: null,
  notifPermissionAsked: false,
};

const SEED_PASSENGERS: Passenger[] = [
  { id: 'p-1', name: 'Shaik Rahman', age: 23, gender: 'M', berth: 'Lower' },
  { id: 'p-2', name: 'Amina Begum', age: 49, gender: 'F', berth: 'Lower' },
];

const SEED_HISTORY: PastTripRecord[] = [
  {
    id: 'h-1',
    dateLabel: '14 Dec 2026',
    route: 'SC → BZA → MAS',
    trains: '12728 → 12622',
    outcome: 'made_it',
    delayMinutes: 18,
    minutesSaved: 35,
    note: 'Early alert prompted fast transfer to PF 4.',
  },
  {
    id: 'h-2',
    dateLabel: '02 Dec 2026',
    route: 'SC → BZA → MAS',
    trains: '12704 → 12839',
    outcome: 'missed',
    delayMinutes: 54,
    minutesSaved: 110,
    note: 'Rebooked early on Pinakini Express before platform rush.',
  },
];

const STORAGE_KEY = 'fog-mode-state-v2';
const LIVE_CACHE_KEY = 'fog-mode-live-cache-v1';
const REFRESH_INTERVAL_MS = 60_000;

interface PersistedSlice {
  onboardingDone: boolean;
  coachMarksDone: boolean;
  trips: SavedTrip[];
  activeTripId: string;
  tickets: SimulatedTicket[];
  savedPassengers: Passenger[];
  history: PastTripRecord[];
  settings: FogSettings;
}

interface LiveCacheSlice {
  trainA: LiveTrainData;
  trainB: LiveTrainData;
  savedAtUtc: string;
}

function getLocalDateStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getLocalClockHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function formatHHMMFromIso(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function fmtMinutes(m: number): string {
  const r = Math.max(0, Math.round(m));
  return `${String(Math.floor(r / 60) % 24).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}`;
}

/**
 * Default real Indian Railways corridor:
 * 12728 Godavari Express (SC -> BZA) connecting to 12622 Tamil Nadu Express (BZA -> MAS).
 */
export function makeHeroJourney(): Journey {
  const date = getLocalDateStr();
  return {
    id: 'live-12728-12622',
    userId: 'local-user',
    trainA: {
      trainNo: '12728',
      trainName: 'Godavari Express',
      fromCode: 'SC',
      toCode: 'BZA',
      scheduledDepartureUtc: istTimeToUtc(date, '17:15', 0),
      scheduledArrivalUtc: istTimeToUtc(date, '22:45', 0),
      platform: null,
    },
    trainB: {
      trainNo: '12622',
      trainName: 'Tamil Nadu Express',
      fromCode: 'BZA',
      toCode: 'MAS',
      scheduledDepartureUtc: istTimeToUtc(date, '00:50', 1),
      scheduledArrivalUtc: istTimeToUtc(date, '07:05', 1),
      platform: null,
    },
    interchangeCode: 'BZA',
    preferences: {
      pace: 'normal',
      needsStepFree: false,
      alertChannel: 'email_and_app',
      email: 'passenger@example.com',
    },
    status: 'INSUFFICIENT_DATA',
    active: true,
    simulated: false,
    suppressedAlertCount: 0,
    createdAtUtc: new Date().toISOString(),
    updatedAtUtc: new Date().toISOString(),
  };
}

function loadPersisted(): PersistedSlice {
  const defaultTrip: SavedTrip = {
    journey: makeHeroJourney(),
    alertChannel: 'in_app',
    luggageExtraMinutes: 0,
    knownPlatform: false,
    label: 'SC → BZA → MAS (12728 → 12622)',
  };

  const fallback: PersistedSlice = {
    onboardingDone: true, // keep straight into live view after real-data switch
    coachMarksDone: true,
    trips: [defaultTrip],
    activeTripId: defaultTrip.journey.id,
    tickets: [],
    savedPassengers: SEED_PASSENGERS,
    history: SEED_HISTORY,
    settings: DEFAULT_SETTINGS,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedSlice>;
    return {
      ...fallback,
      ...parsed,
      trips: Array.isArray(parsed.trips) && parsed.trips.length > 0 ? parsed.trips : fallback.trips,
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
      savedPassengers: Array.isArray(parsed.savedPassengers)
        ? parsed.savedPassengers
        : SEED_PASSENGERS,
      history: Array.isArray(parsed.history) ? parsed.history : SEED_HISTORY,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return fallback;
  }
}

function loadLiveCache(): LiveCacheSlice | null {
  try {
    const raw = localStorage.getItem(LIVE_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LiveCacheSlice;
  } catch {
    return null;
  }
}

function buildEmptyEvaluation(journey: Journey, station: Station): RiskEvaluation {
  const nowUtc = new Date().toISOString();
  const res = evaluateJourneyRisk({
    journey,
    station,
    nowUtc,
    update: {
      trainNo: journey.trainA.trainNo,
      serviceDate: getLocalDateStr(),
      scheduledArrivalUtc: journey.trainA.scheduledArrivalUtc,
      estimatedArrivalUtc: null,
      delayMinutes: null,
      updateTimestampUtc: nowUtc,
      platform: null,
      trainBPlatform: null,
      dataQuality: 'MISSING',
      providerId: 'railradar',
      simulated: false,
      providerReliability: 0.5,
      missingFields: ['estimatedArrivalUtc', 'delayMinutes', 'platform'],
    },
  });
  return res.evaluation;
}

function evaluateFromLiveData(params: {
  journey: Journey;
  station: Station;
  trainA: LiveTrainData;
  trainB: LiveTrainData;
  prev: SimSnapshot | null;
}): {
  snapshot: SimSnapshot;
  updatedJourney: Journey;
  newAlert: AlertRecord | null;
  statusChanged: boolean;
} {
  const { journey, station, trainA, trainB, prev } = params;
  const nowUtc = new Date().toISOString();
  const today = getLocalDateStr();

  // Build absolute UTC schedules from real API HH:mm responses
  const aArrUtc = trainA.scheduledArrival
    ? istTimeToUtc(today, trainA.scheduledArrival, 0)
    : journey.trainA.scheduledArrivalUtc;
  const aDepOriginUtc = trainA.startTime
    ? istTimeToUtc(today, trainA.startTime, 0)
    : journey.trainA.scheduledDepartureUtc;

  let bDepUtc = trainB.scheduledDeparture
    ? istTimeToUtc(today, trainB.scheduledDeparture, 0)
    : journey.trainB.scheduledDepartureUtc;
  // Handle overnight crossover (e.g. Train A arrives 22:45, Train B leaves 00:50 next day)
  if (Date.parse(bDepUtc) < Date.parse(aArrUtc) - 6 * 3600_000) {
    bDepUtc = new Date(Date.parse(bDepUtc) + 24 * 3600_000).toISOString();
  }

  const updatedJourney: Journey = {
    ...journey,
    simulated: false,
    trainA: {
      ...journey.trainA,
      trainName: trainA.trainName ?? journey.trainA.trainName,
      scheduledDepartureUtc: aDepOriginUtc,
      scheduledArrivalUtc: aArrUtc,
      platform: trainA.platform,
    },
    trainB: {
      ...journey.trainB,
      trainName: trainB.trainName ?? journey.trainB.trainName,
      scheduledDepartureUtc: bDepUtc,
      platform: trainB.platform,
    },
  };

  const hasDelay = trainA.delayMinutes !== null && Number.isFinite(trainA.delayMinutes);
  const estArrUtc = hasDelay
    ? new Date(Date.parse(aArrUtc) + trainA.delayMinutes! * 60_000).toISOString()
    : null;

  const progress =
    trainA.progressRatio !== null && Number.isFinite(trainA.progressRatio)
      ? Math.min(1, Math.max(0, trainA.progressRatio > 1 ? trainA.progressRatio / 100 : trainA.progressRatio))
      : 0.5;
  const poly = getRoutePolyline(journey.trainA.fromCode, journey.trainA.toCode);
  const pos = interpolateAlongPolyline(poly, progress);

  const missing: string[] = [];
  if (!trainA.platform) missing.push('platform');
  if (!hasDelay) missing.push('delayMinutes');
  if (!estArrUtc) missing.push('estimatedArrivalUtc');

  const update: NormalizedTrainUpdate = {
    trainNo: trainA.trainNumber,
    serviceDate: today,
    scheduledArrivalUtc: aArrUtc,
    estimatedArrivalUtc: estArrUtc,
    delayMinutes: hasDelay ? trainA.delayMinutes : null,
    updateTimestampUtc: trainA.lastUpdatedUtc,
    platform: trainA.platform,
    trainBPlatform: trainB.platform,
    currentPosition: pos,
    currentStationName: trainA.currentStationName,
    progressRatio: progress,
    dataQuality: !trainA.runningToday ? 'MISSING' : hasDelay ? 'GOOD' : 'DEGRADED',
    providerId: 'railradar',
    simulated: false,
    providerReliability: 0.92,
    missingFields: missing,
  };

  const riskOut = evaluateJourneyRisk({
    journey: updatedJourney,
    station,
    update,
    nowUtc,
    previousDelayHistory: prev?.delayHistory.slice(-4) ?? [],
    hysteresisState: prev?.hysteresis ?? null,
    evaluationId: `live-${Date.now()}`,
  });

  const evaluation = riskOut.evaluation;
  const alternatives = rankAlternatives({
    journey: updatedJourney,
    evaluation,
    freshnessMinutes: Math.round(evaluation.updateAgeMinutes ?? 0),
  });

  let alerts = prev?.alerts ?? [];
  let deliveries = prev?.deliveries ?? [];
  let suppressedCount = prev?.suppressedCount ?? 0;
  let newAlert: AlertRecord | null = null;

  if (prev?.prevEval) {
    const decision = decideAlert({
      journey: updatedJourney,
      previousEvaluation: prev.prevEval,
      currentEvaluation: evaluation,
      topAlternative: alternatives[0] ?? null,
      recentAlerts: alerts,
      nowUtc,
      alertId: `alert-${Date.now()}`,
    });
    if (decision.action === 'send' && decision.alert) {
      if (!alerts.some((a) => a.fingerprint === decision.alert!.fingerprint)) {
        newAlert = { ...decision.alert, simulated: false, deliveryStatus: 'delivered' };
        alerts = [newAlert, ...alerts];
        deliveries = [
          {
            id: `del-${newAlert.id}`,
            alertId: newAlert.id,
            journeyId: journey.id,
            channel: 'in_app',
            status: 'delivered',
            attempts: 1,
            lastAttemptAtUtc: nowUtc,
            recipient: 'in-app-inbox',
            simulated: false,
          },
          ...deliveries,
        ];
      } else {
        suppressedCount += 1;
      }
    } else if (hasDelay) {
      suppressedCount += 1;
    }
  }

  return {
    snapshot: {
      simMin: new Date().getHours() * 60 + new Date().getMinutes(),
      delayHistory: hasDelay
        ? [...(prev?.delayHistory ?? []), trainA.delayMinutes!].slice(-60)
        : (prev?.delayHistory ?? []),
      hysteresis: riskOut.nextHysteresisState,
      prevEval: evaluation,
      evaluation,
      alternatives,
      alerts,
      deliveries,
      suppressedCount,
      prevDelay: trainA.delayMinutes,
    },
    updatedJourney,
    newAlert,
    statusChanged: Boolean(prev && prev.evaluation.status !== evaluation.status),
  };
}

interface FogModeContextValue {
  journey: Journey;
  activeTrip: SavedTrip | null;
  trips: SavedTrip[];
  stations: Station[];
  snap: SimSnapshot;
  simClockText: string; // real device local HH:MM
  liveStatus: LiveFetchStatus;
  liveError: string | null;
  lastUpdatedText: string | null;
  liveTrainA: LiveTrainData | null;
  liveTrainB: LiveTrainData | null;
  refreshLiveData: () => Promise<void>;
  // Preserved store shape for compatibility with Plan / Book / Alerts / Settings
  scenario: HeroScenario;
  speed: HeroSpeed;
  platformKnown: boolean;
  paused: boolean;
  finished: boolean;
  unreadAlerts: number;
  dark: boolean;
  theme: FogTheme;
  toastMsg: string | null;
  fxClass: string;
  shaking: boolean;
  sheetOpen: boolean;
  isOnline: boolean;
  onboardingDone: boolean;
  coachMarksDone: boolean;
  guidedDemo: GuidedDemoState;
  tickets: SimulatedTicket[];
  savedPassengers: Passenger[];
  history: PastTripRecord[];
  settings: FogSettings;
  selectedBookingTrainNo: string | null;
  setSelectedBookingTrainNo: (trainNo: string | null) => void;
  setSheetOpen: (open: boolean) => void;
  selectScenario: (sc: HeroScenario) => void;
  restart: () => void;
  togglePause: () => void;
  cycleSpeed: () => void;
  togglePlatformKnown: () => void;
  addDelay: () => void;
  markAlertRead: (id: string) => void;
  handleCycleTheme: () => void;
  toast: (msg: string) => void;
  completeOnboarding: (showCoach?: boolean) => void;
  completeCoachMarks: () => void;
  replayTour: () => void;
  startGuidedDemo: (onNavigate?: (path: string) => void) => void;
  stopGuidedDemo: () => void;
  addTrip: (trip: SavedTrip) => void;
  selectTrip: (id: string) => void;
  deleteTrip: (id: string) => void;
  clearAllTrips: () => void;
  addTicket: (ticket: SimulatedTicket) => void;
  deleteTicket: (id: string) => void;
  addSavedPassenger: (p: Passenger) => void;
  updateSettings: (patch: Partial<FogSettings>) => void;
  snoozeAlerts: (minutes: number) => void;
  clearSnooze: () => void;
  resetDemoData: () => void;
}

const FogModeContext = createContext<FogModeContextValue | null>(null);

export function FogModeProvider({ children }: { children: ReactNode }) {
  const { dark, theme, cycleTheme } = useTheme();
  const initial = useMemo(() => loadPersisted(), []);
  const cachedLive = useMemo(() => loadLiveCache(), []);

  const [stations] = useState<Station[]>(SEED_STATIONS);
  const [onboardingDone, setOnboardingDone] = useState(initial.onboardingDone);
  const [coachMarksDone, setCoachMarksDone] = useState(initial.coachMarksDone);
  const [trips, setTrips] = useState<SavedTrip[]>(initial.trips);
  const [activeTripId, setActiveTripId] = useState<string>(initial.activeTripId);
  const [tickets, setTickets] = useState<SimulatedTicket[]>(initial.tickets);
  const [savedPassengers, setSavedPassengers] = useState<Passenger[]>(initial.savedPassengers);
  const [history, setHistory] = useState<PastTripRecord[]>(initial.history);
  const [settings, setSettings] = useState<FogSettings>(initial.settings);
  const [selectedBookingTrainNo, setSelectedBookingTrainNo] = useState<string | null>(null);

  // Real device clock updating every second (cleaned up on unmount)
  const [clockText, setClockText] = useState<string>(() => getLocalClockHHMM());
  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(getLocalClockHHMM());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Live API state
  const [liveStatus, setLiveStatus] = useState<LiveFetchStatus>('loading');
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveTrainA, setLiveTrainA] = useState<LiveTrainData | null>(cachedLive?.trainA ?? null);
  const [liveTrainB, setLiveTrainB] = useState<LiveTrainData | null>(cachedLive?.trainB ?? null);
  const [lastUpdatedUtc, setLastUpdatedUtc] = useState<string | null>(
    cachedLive?.savedAtUtc ?? null,
  );

  // Preserved UI state
  const [scenario, setScenario] = useState<HeroScenario>('creep');
  const [speed, setSpeed] = useState<HeroSpeed>(1);
  const [platformKnown, setPlatformKnown] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [guidedDemo, setGuidedDemo] = useState<GuidedDemoState>({
    active: false,
    step: 0,
    caption: '',
    progress: 0,
  });

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [fxClass, setFxClass] = useState('');
  const [shaking, setShaking] = useState(false);
  const openedCritSheetRef = useRef(false);

  const activeTrip = useMemo(
    () => trips.find((tr) => tr.journey.id === activeTripId) ?? trips[0] ?? null,
    [trips, activeTripId],
  );
  const baseJourney = useMemo(() => activeTrip?.journey ?? makeHeroJourney(), [activeTrip]);
  const [journey, setJourney] = useState<Journey>(baseJourney);
  const interchangeStation = STATION_BY_CODE[baseJourney.interchangeCode] ?? SEED_STATIONS[1];

  const [snap, setSnap] = useState<SimSnapshot>(() => {
    const emptyEval = buildEmptyEvaluation(baseJourney, interchangeStation);
    if (cachedLive) {
      return evaluateFromLiveData({
        journey: baseJourney,
        station: interchangeStation,
        trainA: cachedLive.trainA,
        trainB: cachedLive.trainB,
        prev: null,
      }).snapshot;
    }
    return {
      simMin: new Date().getHours() * 60 + new Date().getMinutes(),
      delayHistory: [],
      hysteresis: null,
      prevEval: null,
      evaluation: emptyEval,
      alternatives: rankAlternatives({ journey: baseJourney, evaluation: emptyEval }),
      alerts: [],
      deliveries: [],
      suppressedCount: 0,
      prevDelay: null,
    };
  });

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2800);
  }, []);

  const triggerTransitionFx = useCallback(
    (nextStatus: RiskStatus, alertTitle?: string) => {
      document.body.dataset.s = nextStatus;
      if (nextStatus === 'CRITICAL' || nextStatus === 'AT_RISK' || nextStatus === 'SAFE') {
        setFxClass('');
        window.requestAnimationFrame(() => setFxClass(nextStatus.toLowerCase()));
        window.setTimeout(() => setFxClass(''), 1200);
      }
      if (nextStatus === 'CRITICAL') {
        setShaking(true);
        window.setTimeout(() => setShaking(false), 600);
        triggerHaptic([120, 60, 180]);
        if (settings.soundEnabled) playStationChime();
        if (settings.hornEnabled) playDistantTrainHorn();
        toast(alertTitle ?? 'Connection critical');
        if (!openedCritSheetRef.current) {
          openedCritSheetRef.current = true;
          window.setTimeout(() => setSheetOpen(true), 700);
        }
      } else if (alertTitle) {
        toast(alertTitle);
      }
    },
    [toast, settings.soundEnabled, settings.hornEnabled],
  );

  // Fetch REAL train data from our backend proxy (/api/train/:number) — ZERO API key in browser!
  const refreshLiveData = useCallback(async () => {
    const trainANo = baseJourney.trainA.trainNo;
    const trainBNo = baseJourney.trainB.trainNo;
    const interchange = baseJourney.interchangeCode;

    try {
      const [resA, resB] = await Promise.all([
        api.getLiveTrain(trainANo, interchange),
        api.getLiveTrain(trainBNo, interchange),
      ]);

      if (!resA.runningToday && resA.delayMinutes === null) {
        setLiveStatus('error');
        setLiveError(`Train ${trainANo} is not running today or live delay is unavailable.`);
        return;
      }

      const nowIso = new Date().toISOString();
      setLiveTrainA(resA);
      setLiveTrainB(resB);
      setPlatformKnown(Boolean(resA.platform && resB.platform));
      setLastUpdatedUtc(nowIso);
      setLiveStatus('live');
      setLiveError(null);

      try {
        localStorage.setItem(
          LIVE_CACHE_KEY,
          JSON.stringify({ trainA: resA, trainB: resB, savedAtUtc: nowIso } satisfies LiveCacheSlice),
        );
      } catch {
        // Ignore quota errors
      }

      setSnap((prev) => {
        const result = evaluateFromLiveData({
          journey: baseJourney,
          station: interchangeStation,
          trainA: resA,
          trainB: resB,
          prev,
        });
        setJourney(result.updatedJourney);
        if (result.statusChanged) {
          window.setTimeout(() => {
            triggerTransitionFx(result.snapshot.evaluation.status, result.newAlert?.title);
          }, 0);
        }
        return result.snapshot;
      });
    } catch (err: unknown) {
      setLiveStatus('error');
      const rawMsg = err instanceof Error ? err.message : 'Unable to reach live train API proxy.';
      setLiveError(
        rawMsg.includes('RAILRADAR_API_KEY')
          ? 'Live data unavailable — set RAILRADAR_API_KEY on the backend proxy.'
          : rawMsg.includes('429')
            ? 'Live data unavailable — RailRadar API rate limit reached.'
            : 'Live data unavailable — keeping last known values if available.',
      );
    }
  }, [baseJourney, interchangeStation, triggerTransitionFx]);

  // Initial fetch + refresh every 60s + refresh on tab focus
  useEffect(() => {
    refreshLiveData();
    const interval = window.setInterval(() => {
      refreshLiveData();
    }, REFRESH_INTERVAL_MS);

    const onFocus = () => refreshLiveData();
    const onVis = () => {
      if (document.visibilityState === 'visible') refreshLiveData();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [refreshLiveData]);

  // Persist user data
  useEffect(() => {
    try {
      const payload: PersistedSlice = {
        onboardingDone,
        coachMarksDone,
        trips,
        activeTripId,
        tickets,
        savedPassengers,
        history,
        settings,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [
    onboardingDone,
    coachMarksDone,
    trips,
    activeTripId,
    tickets,
    savedPassengers,
    history,
    settings,
  ]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.textSize = settings.textSize;
    root.dataset.fogBoost = settings.fogBoost ? 'on' : 'off';
    root.dataset.reduceMotion = settings.reduceMotion ? 'on' : 'off';
  }, [settings.textSize, settings.fogBoost, settings.reduceMotion]);

  useEffect(() => {
    document.body.dataset.s = snap.evaluation.status;
  }, [snap.evaluation.status]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const unreadAlerts = snap.alerts.filter((a) => !a.read).length;

  const value: FogModeContextValue = {
    journey,
    activeTrip,
    trips,
    stations,
    snap,
    simClockText: clockText,
    liveStatus,
    liveError,
    lastUpdatedText: formatHHMMFromIso(lastUpdatedUtc),
    liveTrainA,
    liveTrainB,
    refreshLiveData,
    scenario,
    speed,
    platformKnown,
    paused,
    finished: false,
    unreadAlerts,
    dark,
    theme,
    toastMsg,
    fxClass,
    shaking,
    sheetOpen,
    isOnline,
    onboardingDone,
    coachMarksDone,
    guidedDemo,
    tickets,
    savedPassengers,
    history,
    settings,
    selectedBookingTrainNo,
    setSelectedBookingTrainNo,
    setSheetOpen,
    // Simulation paths disabled — actions refresh real API instead
    selectScenario: (sc) => {
      setScenario(sc);
      refreshLiveData();
      toast('Live mode active — refreshed real train data');
    },
    restart: () => {
      refreshLiveData();
      toast('Refreshed live RailRadar data');
    },
    togglePause: () => setPaused((p) => !p),
    cycleSpeed: () => setSpeed((s) => (s === 1 ? 3 : s === 3 ? 8 : 1)),
    togglePlatformKnown: () => setPlatformKnown((v) => !v),
    addDelay: () => {
      refreshLiveData();
      toast('Simulated delay disabled — using real API delay');
    },
    markAlertRead: (id) =>
      setSnap((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) => (a.id === id ? { ...a, read: true } : a)),
      })),
    handleCycleTheme: () => {
      const next = cycleTheme();
      toast(`Theme: ${THEME_LABEL[next]}`);
    },
    toast,
    completeOnboarding: (showCoach = true) => {
      setOnboardingDone(true);
      if (!showCoach) setCoachMarksDone(true);
    },
    completeCoachMarks: () => setCoachMarksDone(true),
    replayTour: () => {
      setOnboardingDone(false);
      setCoachMarksDone(false);
    },
    startGuidedDemo: () => {
      refreshLiveData();
      toast('Refreshed live train feed');
    },
    stopGuidedDemo: () => setGuidedDemo({ active: false, step: 0, caption: '', progress: 0 }),
    addTrip: (trip) => {
      setTrips((prev) => [trip, ...prev]);
      setActiveTripId(trip.journey.id);
      setJourney(trip.journey);
      toast(`Saved trip: ${trip.label}`);
    },
    selectTrip: (id) => {
      const found = trips.find((t) => t.journey.id === id);
      if (!found) return;
      setActiveTripId(id);
      setJourney(found.journey);
      toast(`Switched to ${found.label}`);
    },
    deleteTrip: (id) =>
      setTrips((prev) => {
        const next = prev.filter((t) => t.journey.id !== id);
        if (activeTripId === id && next[0]) setActiveTripId(next[0].journey.id);
        return next;
      }),
    clearAllTrips: () => {
      setTrips([]);
      toast('Cleared trips');
    },
    addTicket: (ticket) => setTickets((prev) => [ticket, ...prev]),
    deleteTicket: (id) => setTickets((prev) => prev.filter((t) => t.id !== id)),
    addSavedPassenger: (p) =>
      setSavedPassengers((prev) =>
        prev.some((x) => x.name.toLowerCase() === p.name.toLowerCase()) ? prev : [p, ...prev].slice(0, 8),
      ),
    updateSettings: (patch) => setSettings((prev) => ({ ...prev, ...patch })),
    snoozeAlerts: (minutes) => {
      setSettings((prev) => ({ ...prev, alertsSnoozedUntil: Date.now() + minutes * 60_000 }));
      toast(`Alerts snoozed for ${minutes} min`);
    },
    clearSnooze: () => {
      setSettings((prev) => ({ ...prev, alertsSnoozedUntil: null }));
      toast('Alert snooze cleared');
    },
    resetDemoData: () => {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LIVE_CACHE_KEY);
      const fresh = makeHeroJourney();
      setTrips([
        {
          journey: fresh,
          alertChannel: 'in_app',
          luggageExtraMinutes: 0,
          knownPlatform: false,
          label: 'SC → BZA → MAS (12728 → 12622)',
        },
      ]);
      setActiveTripId(fresh.id);
      setJourney(fresh);
      setTickets([]);
      setSettings(DEFAULT_SETTINGS);
      setLiveTrainA(null);
      setLiveTrainB(null);
      setLastUpdatedUtc(null);
      refreshLiveData();
    },
  };

  return <FogModeContext.Provider value={value}>{children}</FogModeContext.Provider>;
}

export function useFogMode() {
  const ctx = useContext(FogModeContext);
  if (!ctx) throw new Error('useFogMode must be used inside FogModeProvider');
  return ctx;
}
