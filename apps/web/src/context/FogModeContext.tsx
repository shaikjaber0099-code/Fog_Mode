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
  addMinutesUtc,
  buildSimulatedUpdate,
  createInitialSimulationState,
  decideAlert,
  DEMO_JOURNEY_ID,
  evaluateJourneyRisk,
  getIstDateString,
  istTimeToUtc,
  rankAlternatives,
  SEED_STATIONS,
  STATION_BY_CODE,
  type AlertRecord,
  type AlternativeTrain,
  type DeliveryRecord,
  type HysteresisState,
  type Journey,
  type RiskEvaluation,
  type RiskStatus,
  type SimScenarioId,
  type Station,
} from '@fog-mode/shared';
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
const LEGACY_LIVE_CACHE_KEY = 'fog-mode-live-cache-v1';

// Simulated hero timeline: starts at 17:00 IST, Train A due 18:00, Train B departs 18:45 (105m window)
const SIM_BASE_DATE = '2026-12-19';
const SIM_START_MIN = 17 * 60; // 17:00
const SIM_MAX_ELAPSED = 45; // runs up to 17:45 IST (45 simulated minutes)

const SCENARIO_MAP: Record<HeroScenario, SimScenarioId> = {
  creep: 'creeping_delay',
  recover: 'delay_recovery',
  stale: 'stale_feed',
  ontime: 'on_time',
};

const GUIDED_DEMO_STEPS = [
  {
    caption: 'Start: Train 12728 (Godavari Exp) is slightly behind. Status SAFE with clear margin.',
    path: '/',
    scenario: 'creep' as HeroScenario,
    elapsed: 0,
    delayOverride: null as number | null,
    progress: 16,
  },
  {
    caption: 'Delay creeps up past 24m. Transfer buffer shrinks and fog thickens → AT RISK.',
    path: '/',
    scenario: 'creep' as HeroScenario,
    elapsed: 6,
    delayOverride: null as number | null,
    progress: 40,
  },
  {
    caption: 'Delay hits 45m+. Connection turns CRITICAL — ranked backup trains are ready.',
    path: '/',
    scenario: 'creep' as HeroScenario,
    elapsed: 12,
    delayOverride: null as number | null,
    progress: 64,
  },
  {
    caption: 'Plan shows the live simulated map, walking-time estimator, and backup trains.',
    path: '/plan',
    scenario: 'creep' as HeroScenario,
    elapsed: 12,
    delayOverride: null as number | null,
    progress: 82,
  },
  {
    caption: 'Alerts logs every status escalation with anti-fatigue suppression.',
    path: '/alerts',
    scenario: 'creep' as HeroScenario,
    elapsed: 12,
    delayOverride: null as number | null,
    progress: 100,
  },
];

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

export function fmtMinutes(m: number): string {
  const r = Math.max(0, Math.round(m));
  return `${String(Math.floor(r / 60) % 24).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}`;
}

/**
 * Default SIMULATED hero corridor:
 * 12728 Godavari Express (SC -> BZA, 12:20 -> 18:00) connecting to
 * 12622 Tamil Nadu Express (BZA -> MAS, 18:45 -> 01:05+1).
 */
export function makeHeroJourney(): Journey {
  return {
    id: DEMO_JOURNEY_ID,
    userId: 'demo-user',
    trainA: {
      trainNo: '12728',
      trainName: 'Godavari Express',
      fromCode: 'SC',
      toCode: 'BZA',
      scheduledDepartureUtc: istTimeToUtc(SIM_BASE_DATE, '12:20', 0),
      scheduledArrivalUtc: istTimeToUtc(SIM_BASE_DATE, '18:00', 0),
      platform: '1',
    },
    trainB: {
      trainNo: '12622',
      trainName: 'Tamil Nadu Express',
      fromCode: 'BZA',
      toCode: 'MAS',
      scheduledDepartureUtc: istTimeToUtc(SIM_BASE_DATE, '18:45', 0),
      scheduledArrivalUtc: istTimeToUtc(SIM_BASE_DATE, '01:05', 1),
      platform: '4',
    },
    interchangeCode: 'BZA',
    preferences: {
      pace: 'normal',
      needsStepFree: false,
      alertChannel: 'email_and_app',
      email: 'passenger@example.com',
    },
    status: 'SAFE',
    active: true,
    simulated: true,
    suppressedAlertCount: 0,
    createdAtUtc: istTimeToUtc(SIM_BASE_DATE, '12:00', 0),
    updatedAtUtc: istTimeToUtc(SIM_BASE_DATE, '17:00', 0),
  };
}

function getSimStartMinutes(journey: Journey): number {
  const arrUtc = journey.trainA.scheduledArrivalUtc;
  const arrIstDate = getIstDateString(arrUtc);
  const startUtc = addMinutesUtc(arrUtc, -60);
  const startDate = getIstDateString(startUtc);
  const ms = Date.parse(startUtc) + 5.5 * 60 * 60 * 1000;
  const ist = new Date(ms);
  const hhmm = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  return startDate === arrIstDate ? hhmm : SIM_START_MIN;
}

function getSimNowUtc(journey: Journey, elapsedSimMinutes: number): string {
  return addMinutesUtc(journey.trainA.scheduledArrivalUtc, -60 + elapsedSimMinutes);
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
    onboardingDone: true,
    coachMarksDone: true,
    trips: [],
    activeTripId: '',
    tickets: [],
    savedPassengers: SEED_PASSENGERS,
    history: SEED_HISTORY,
    settings: DEFAULT_SETTINGS,
  };

  try {
    // Clean up legacy live-API cache if present
    localStorage.removeItem(LEGACY_LIVE_CACHE_KEY);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedSlice>;

    // Migrate any persisted live-mode hero trip back to the simulated hero journey
    let trips = Array.isArray(parsed.trips) ? parsed.trips : fallback.trips;
    let activeTripId = parsed.activeTripId ?? fallback.activeTripId;

    trips = trips.map((tr) => {
      if (tr.journey.id === 'live-12728-12622') {
        if (activeTripId === 'live-12728-12622') activeTripId = defaultTrip.journey.id;
        return defaultTrip;
      }
      return tr;
    });

    if (trips.length > 0 && !trips.some((tr) => tr.journey.id === activeTripId)) {
      activeTripId = trips[0].journey.id;
    }

    return {
      ...fallback,
      ...parsed,
      trips,
      activeTripId,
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

function stepSimulation(params: {
  journey: Journey;
  station: Station;
  scenario: HeroScenario;
  elapsed: number;
  platformKnown: boolean;
  manualDelayOverride: number | null;
  atRiskThreshold: number;
  prev: SimSnapshot | null;
}): {
  snapshot: SimSnapshot;
  newAlert: AlertRecord | null;
  statusChanged: boolean;
} {
  const {
    journey,
    station,
    scenario,
    elapsed,
    platformKnown,
    manualDelayOverride,
    atRiskThreshold,
    prev,
  } = params;

  const simStartMin = getSimStartMinutes(journey);
  const simMin = simStartMin + elapsed;
  const nowUtc = getSimNowUtc(journey, elapsed);

  const simState = createInitialSimulationState(journey.id, nowUtc, SCENARIO_MAP[scenario], 1);
  simState.elapsedSimMinutes = elapsed;
  simState.tickCount = Math.round(elapsed);
  simState.manualDelayOverride = manualDelayOverride;
  simState.missingPlatformInjected = !platformKnown;

  const update = buildSimulatedUpdate(journey, simState, nowUtc);
  if (platformKnown && update.dataQuality !== 'OUTAGE') {
    update.platform = journey.trainA.platform ?? '1';
    update.trainBPlatform = journey.trainB.platform ?? '4';
    update.missingFields = update.missingFields.filter((f) => f !== 'platform');
  }

  const effectiveStation: Station = {
    ...station,
    transfer: {
      ...station.transfer,
      safetyMarginMinutes: atRiskThreshold,
    },
  };

  const riskOut = evaluateJourneyRisk({
    journey,
    station: effectiveStation,
    update,
    nowUtc,
    previousDelayHistory: prev?.delayHistory.slice(-4) ?? [],
    hysteresisState: prev?.hysteresis ?? null,
    evaluationId: `sim-${journey.id}-${Math.round(elapsed)}-${manualDelayOverride ?? 'auto'}`,
  });

  const evaluation = riskOut.evaluation;
  const alternatives = rankAlternatives({
    journey,
    evaluation,
    freshnessMinutes: Math.round(evaluation.updateAgeMinutes ?? 0),
  });

  let alerts = prev?.alerts ?? [];
  let deliveries = prev?.deliveries ?? [];
  let suppressedCount = prev?.suppressedCount ?? 0;
  let newAlert: AlertRecord | null = null;

  if (prev?.prevEval) {
    const decision = decideAlert({
      journey,
      previousEvaluation: prev.prevEval,
      currentEvaluation: evaluation,
      topAlternative: alternatives[0] ?? null,
      recentAlerts: alerts,
      nowUtc,
      alertId: `alert-${Date.now()}-${Math.round(elapsed)}`,
    });
    if (decision.action === 'send' && decision.alert) {
      if (!alerts.some((a) => a.fingerprint === decision.alert!.fingerprint)) {
        newAlert = { ...decision.alert, simulated: true, deliveryStatus: 'delivered' };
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
            simulated: true,
          },
          ...deliveries,
        ];
      } else {
        suppressedCount += 1;
      }
    } else if (update.delayMinutes !== null) {
      suppressedCount += 1;
    }
  }

  return {
    snapshot: {
      simMin,
      delayHistory:
        update.delayMinutes !== null
          ? [...(prev?.delayHistory ?? []), update.delayMinutes].slice(-60)
          : (prev?.delayHistory ?? []),
      hysteresis: riskOut.nextHysteresisState,
      prevEval: evaluation,
      evaluation,
      alternatives,
      alerts,
      deliveries,
      suppressedCount,
      prevDelay: update.delayMinutes,
    },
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
  simClockText: string;
  scenario: HeroScenario;
  speed: HeroSpeed;
  platformKnown: boolean;
  paused: boolean;
  finished: boolean;
  elapsed: number;
  maxElapsed: number;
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
  seekElapsed: (next: number) => void;
  setSimSpeed: (s: HeroSpeed) => void;
  setSimPaused: (p: boolean) => void;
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

  // Simulation controls state
  const [scenario, setScenario] = useState<HeroScenario>('creep');
  const [speed, setSpeed] = useState<HeroSpeed>(1);
  const [platformKnown, setPlatformKnown] = useState(false);
  const [paused, setPaused] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [manualDelayOverride, setManualDelayOverride] = useState<number | null>(null);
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
  const guidedTimerRef = useRef<number | null>(null);
  const [fxClass, setFxClass] = useState('');
  const [shaking, setShaking] = useState(false);
  const openedCritSheetRef = useRef(false);

  const activeTrip = useMemo(
    () => trips.find((tr) => tr.journey.id === activeTripId) ?? trips[0] ?? null,
    [trips, activeTripId],
  );
  const journey = useMemo(() => activeTrip?.journey ?? makeHeroJourney(), [activeTrip]);
  const interchangeStation = STATION_BY_CODE[journey.interchangeCode] ?? SEED_STATIONS[1];

  const [snap, setSnap] = useState<SimSnapshot>(
    () =>
      stepSimulation({
        journey,
        station: interchangeStation,
        scenario: 'creep',
        elapsed: 0,
        platformKnown: false,
        manualDelayOverride: null,
        atRiskThreshold: settings.atRiskThreshold,
        prev: null,
      }).snapshot,
  );

  const finished = elapsed >= SIM_MAX_ELAPSED;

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

  const evaluateAndStore = useCallback(
    (opts: {
      nextJourney?: Journey;
      nextScenario?: HeroScenario;
      nextElapsed?: number;
      nextPlatformKnown?: boolean;
      nextManualDelay?: number | null;
      reset?: boolean;
    }) => {
      const targetJourney = opts.nextJourney ?? journey;
      const targetStation = STATION_BY_CODE[targetJourney.interchangeCode] ?? SEED_STATIONS[1];
      const targetScenario = opts.nextScenario ?? scenario;
      const targetElapsed = opts.nextElapsed ?? elapsed;
      const targetPlatformKnown = opts.nextPlatformKnown ?? platformKnown;
      const targetManualDelay =
        opts.nextManualDelay !== undefined ? opts.nextManualDelay : manualDelayOverride;

      setSnap((prev) => {
        const res = stepSimulation({
          journey: targetJourney,
          station: targetStation,
          scenario: targetScenario,
          elapsed: targetElapsed,
          platformKnown: targetPlatformKnown,
          manualDelayOverride: targetManualDelay,
          atRiskThreshold: settings.atRiskThreshold,
          prev: opts.reset ? null : prev,
        });
        if (!opts.reset && res.statusChanged) {
          window.setTimeout(() => {
            triggerTransitionFx(res.snapshot.evaluation.status, res.newAlert?.title);
          }, 0);
        }
        return res.snapshot;
      });
    },
    [journey, scenario, elapsed, platformKnown, manualDelayOverride, settings.atRiskThreshold, triggerTransitionFx],
  );

  // Simulation clock loop
  useEffect(() => {
    if (paused || finished || guidedDemo.active) return;
    const intervalMs = Math.round(2500 / speed);
    const id = window.setInterval(() => {
      setElapsed((prev) => {
        const next = Math.min(SIM_MAX_ELAPSED, prev + 1);
        evaluateAndStore({ nextElapsed: next });
        return next;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [paused, finished, speed, guidedDemo.active, evaluateAndStore]);

  // Re-evaluate immediately when safety margin threshold changes
  useEffect(() => {
    evaluateAndStore({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.atRiskThreshold]);

  // Cleanup guided demo timer on unmount
  useEffect(() => {
    return () => {
      if (guidedTimerRef.current) window.clearTimeout(guidedTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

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
    document.body.dataset.s =
      trips.length === 0 || (paused && elapsed === 0) ? 'IDLE' : snap.evaluation.status;
  }, [trips.length, paused, elapsed, snap.evaluation.status]);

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

  const stopGuidedDemo = useCallback(() => {
    if (guidedTimerRef.current) {
      window.clearTimeout(guidedTimerRef.current);
      guidedTimerRef.current = null;
    }
    setGuidedDemo({ active: false, step: 0, caption: '', progress: 0 });
  }, []);

  const startGuidedDemo = useCallback(
    (onNavigate?: (path: string) => void) => {
      if (guidedTimerRef.current) window.clearTimeout(guidedTimerRef.current);
      setOnboardingDone(true);
      setPaused(true);
      openedCritSheetRef.current = true; // avoid blocking modal during guided tour

      let idx = 0;
      const runStep = () => {
        const s = GUIDED_DEMO_STEPS[idx];
        if (!s) {
          stopGuidedDemo();
          setPaused(false);
          toast('Guided demo complete — explore freely!');
          return;
        }
        setScenario(s.scenario);
        setElapsed(s.elapsed);
        setManualDelayOverride(s.delayOverride);
        evaluateAndStore({
          nextScenario: s.scenario,
          nextElapsed: s.elapsed,
          nextManualDelay: s.delayOverride,
          reset: idx === 0,
        });
        setGuidedDemo({
          active: true,
          step: idx,
          caption: s.caption,
          progress: s.progress,
        });
        onNavigate?.(s.path);
        idx += 1;
        guidedTimerRef.current = window.setTimeout(runStep, 12_000);
      };
      runStep();
    },
    [evaluateAndStore, stopGuidedDemo, toast],
  );

  const unreadAlerts = snap.alerts.filter((a) => !a.read).length;

  const value: FogModeContextValue = {
    journey,
    activeTrip,
    trips,
    stations,
    snap,
    simClockText: fmtMinutes(snap.simMin),
    scenario,
    speed,
    platformKnown,
    paused,
    finished,
    elapsed,
    maxElapsed: SIM_MAX_ELAPSED,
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
    selectScenario: (sc) => {
      openedCritSheetRef.current = false;
      setScenario(sc);
      setElapsed(0);
      setManualDelayOverride(null);
      setPaused(true);
      evaluateAndStore({
        nextScenario: sc,
        nextElapsed: 0,
        nextManualDelay: null,
        reset: true,
      });
      toast(`Scenario: ${sc.replace(/_/g, ' ')} (SIMULATED)`);
    },
    restart: () => {
      openedCritSheetRef.current = false;
      setElapsed(0);
      setManualDelayOverride(null);
      setPaused(true);
      evaluateAndStore({
        nextElapsed: 0,
        nextManualDelay: null,
        reset: true,
      });
      toast('Simulation restarted');
    },
    togglePause: () => {
      if (finished) return;
      setPaused((p) => !p);
    },
    cycleSpeed: () =>
      setSpeed((s) => {
        const next: HeroSpeed = s === 1 ? 3 : s === 3 ? 8 : 1;
        toast(`Simulation speed: ${next}×`);
        return next;
      }),
    seekElapsed: (next) => {
      const clamped = Math.max(0, Math.min(SIM_MAX_ELAPSED, Math.round(next)));
      setElapsed(clamped);
      evaluateAndStore({ nextElapsed: clamped, reset: clamped === 0 });
    },
    setSimSpeed: (s) => setSpeed(s),
    setSimPaused: (p) => setPaused(p),
    togglePlatformKnown: () =>
      setPlatformKnown((v) => {
        const next = !v;
        evaluateAndStore({ nextPlatformKnown: next });
        toast(next ? 'Platform known: uncertainty reduced' : 'Platform unknown: +8m uncertainty');
        return next;
      }),
    addDelay: () => {
      const nextDelay = Math.max(0, Math.round(snap.prevDelay ?? 0)) + 10;
      setManualDelayOverride(nextDelay);
      evaluateAndStore({ nextManualDelay: nextDelay });
      toast(`Injected +10m delay (now +${nextDelay}m)`);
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
      setOnboardingDone(true);
      setCoachMarksDone(true);
    },
    startGuidedDemo,
    stopGuidedDemo,
    addTrip: (trip) => {
      openedCritSheetRef.current = false;
      setTrips((prev) => [trip, ...prev]);
      setActiveTripId(trip.journey.id);
      setPlatformKnown(trip.knownPlatform);
      setElapsed(0);
      setManualDelayOverride(null);
      setPaused(true);
      evaluateAndStore({
        nextJourney: trip.journey,
        nextPlatformKnown: trip.knownPlatform,
        nextElapsed: 0,
        nextManualDelay: null,
        reset: true,
      });
      toast(`Saved trip: ${trip.label}`);
    },
    selectTrip: (id) => {
      const found = trips.find((t) => t.journey.id === id);
      if (!found) return;
      openedCritSheetRef.current = false;
      setActiveTripId(id);
      setPlatformKnown(found.knownPlatform);
      setElapsed(0);
      setManualDelayOverride(null);
      setPaused(true);
      evaluateAndStore({
        nextJourney: found.journey,
        nextPlatformKnown: found.knownPlatform,
        nextElapsed: 0,
        nextManualDelay: null,
        reset: true,
      });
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
      stopGuidedDemo();
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_LIVE_CACHE_KEY);
      const fresh = makeHeroJourney();
      openedCritSheetRef.current = false;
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
      setTickets([]);
      setSettings(DEFAULT_SETTINGS);
      setScenario('creep');
      setSpeed(1);
      setPlatformKnown(false);
      setElapsed(0);
      setManualDelayOverride(null);
      setPaused(true);
      evaluateAndStore({
        nextJourney: fresh,
        nextScenario: 'creep',
        nextElapsed: 0,
        nextPlatformKnown: false,
        nextManualDelay: null,
        reset: true,
      });
      toast('Demo data reset');
    },
  };

  return <FogModeContext.Provider value={value}>{children}</FogModeContext.Provider>;
}

export function useFogMode() {
  const ctx = useContext(FogModeContext);
  if (!ctx) throw new Error('useFogMode must be used inside FogModeProvider');
  return ctx;
}
