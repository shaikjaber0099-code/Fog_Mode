import type { SavedTrip } from '../../context/FogModeContext';

const PREFIX = 'fogv2_user_journeys_';

export interface UserJourneyRecord {
  trips: SavedTrip[];
  activeTripId: string;
}

export function loadUserJourneys(userId: string): UserJourneyRecord {
  try {
    const raw = localStorage.getItem(`${PREFIX}${userId}`);
    if (!raw) return { trips: [], activeTripId: '' };
    const parsed = JSON.parse(raw) as Partial<UserJourneyRecord>;
    return {
      trips: Array.isArray(parsed.trips) ? parsed.trips : [],
      activeTripId: typeof parsed.activeTripId === 'string' ? parsed.activeTripId : '',
    };
  } catch {
    return { trips: [], activeTripId: '' };
  }
}

export function saveUserJourneys(userId: string, rec: UserJourneyRecord): void {
  try {
    localStorage.setItem(`${PREFIX}${userId}`, JSON.stringify(rec));
  } catch {
    // Ignore quota errors
  }
}
