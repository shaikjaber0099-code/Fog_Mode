import { DEMO_JOURNEY_ID, istTimeToUtc, type Journey } from '@fog-mode/shared';
import type { SavedTrip } from '../../context/FogModeContext';
import type { SeatClassCode } from '../backup-seat-finder/types';
import type { CustomJourneyConfig } from './types';

const STORAGE_KEY = 'fogv2_custom_journey';

type Listener = () => void;
const listeners = new Set<Listener>();

let currentCustom: CustomJourneyConfig | null = loadFromStorage();

function loadFromStorage(): CustomJourneyConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CustomJourneyConfig;
  } catch {
    return null;
  }
}

function notify() {
  listeners.forEach((fn) => fn());
}

export const journeyStore = {
  getCustom(): CustomJourneyConfig | null {
    return currentCustom;
  },

  saveCustom(cfg: CustomJourneyConfig): void {
    currentCustom = cfg;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch {
      // Ignore quota errors
    }
    notify();
  },

  clearCustom(): void {
    currentCustom = null;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore quota errors
    }
    notify();
  },

  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

function hhmmToMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Builds a SavedTrip + Journey in the EXACT shape existing FogModeContext,
 * riskEngine, alertEngine, BookPage, and LiveRouteMap already consume.
 */
export function buildSavedTripFromCustom(cfg: CustomJourneyConfig): SavedTrip {
  const aDepMin = hhmmToMin(cfg.trainADep);
  const aArrMin = hhmmToMin(cfg.trainAArr);
  const aDayShift = aArrMin < aDepMin ? 1 : 0;

  const bDepMin = hhmmToMin(cfg.trainBDep);
  const bArrMin = hhmmToMin(cfg.trainBArr);
  const bStartShift = aDayShift + (bDepMin < aArrMin ? 1 : 0);
  const bEndShift = bStartShift + (bArrMin < bDepMin ? 1 : 0);

  const aDepUtc = istTimeToUtc(cfg.date, cfg.trainADep, 0);
  const aArrUtc = istTimeToUtc(cfg.date, cfg.trainAArr, aDayShift);
  const bDepUtc = istTimeToUtc(cfg.date, cfg.trainBDep, bStartShift);
  const bArrUtc = istTimeToUtc(cfg.date, cfg.trainBArr, bEndShift);

  const journey: Journey = {
    id: cfg.id || `custom-${cfg.fromCode}-${cfg.changeCode}-${cfg.toCode}`,
    userId: 'local-user',
    trainA: {
      trainNo: cfg.trainANo,
      trainName: cfg.trainAName,
      fromCode: cfg.fromCode,
      toCode: cfg.changeCode,
      scheduledDepartureUtc: aDepUtc,
      scheduledArrivalUtc: aArrUtc,
      platform: null,
    },
    trainB: {
      trainNo: cfg.trainBNo,
      trainName: cfg.trainBName,
      fromCode: cfg.changeCode,
      toCode: cfg.toCode,
      scheduledDepartureUtc: bDepUtc,
      scheduledArrivalUtc: bArrUtc,
      platform: null,
    },
    interchangeCode: cfg.changeCode,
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
    createdAtUtc: new Date().toISOString(),
    updatedAtUtc: new Date().toISOString(),
  };

  return {
    journey,
    alertChannel: 'in_app',
    luggageExtraMinutes: 0,
    knownPlatform: false,
    label: cfg.label,
  };
}

export function getActiveBackupDefaults(activeJourneyId: string): {
  preferredClass: SeatClassCode;
  passengers: number;
} {
  const custom = journeyStore.getCustom();
  if (!custom || activeJourneyId === DEMO_JOURNEY_ID || activeJourneyId !== custom.id) {
    return { preferredClass: 'SL', passengers: 1 };
  }
  return {
    preferredClass: custom.preferredClass,
    passengers: custom.passengers,
  };
}
