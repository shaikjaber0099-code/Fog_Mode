import type {
  Coordinates,
  Journey,
  ScheduledTrainOption,
  SimulationScenarioMeta,
  Station,
} from './types.js';
import { addMinutesUtc } from './time.js';

/**
 * Seeded station directory.
 * Hero coordinates match PRD Section 14.4 exactly:
 * - Secunderabad (SC): 17.4344, 78.5013
 * - Vijayawada (BZA): 16.5193, 80.6198
 * - Chennai Central (MAS): 13.0827, 80.2707
 */
export const SEED_STATIONS: Station[] = [
  {
    code: 'SC',
    name: 'Secunderabad Jn',
    state: 'Telangana',
    coords: { lat: 17.4344, lng: 78.5013 },
    platforms: 10,
    transfer: {
      baseWalkMinutes: 10,
      platformKnownExtraMinutes: 2,
      platformUnknownExtraMinutes: 7,
      stepFreeExtraMinutes: 5,
      safetyMarginMinutes: 5,
      label: 'estimated',
      walkingRadiusMeters: 420,
      platformNotes: 'Two foot overbridges with lifts at PF 1, 4, 7 and 10.',
    },
  },
  {
    code: 'BZA',
    name: 'Vijayawada Jn',
    state: 'Andhra Pradesh',
    coords: { lat: 16.5193, lng: 80.6198 },
    platforms: 10,
    transfer: {
      baseWalkMinutes: 12,
      platformKnownExtraMinutes: 2,
      platformUnknownExtraMinutes: 8,
      stepFreeExtraMinutes: 6,
      safetyMarginMinutes: 5,
      label: 'estimated',
      walkingRadiusMeters: 520,
      platformNotes: 'Major junction; switching between PF 1–3 and PF 7–10 takes 12–20 min.',
    },
  },
  {
    code: 'MAS',
    name: 'Chennai Central',
    state: 'Tamil Nadu',
    coords: { lat: 13.0827, lng: 80.2707 },
    platforms: 12,
    transfer: {
      baseWalkMinutes: 11,
      platformKnownExtraMinutes: 2,
      platformUnknownExtraMinutes: 6,
      stepFreeExtraMinutes: 4,
      safetyMarginMinutes: 5,
      label: 'estimated',
      walkingRadiusMeters: 480,
      platformNotes: 'Terminal station; concourse walk connects all mainline platforms.',
    },
  },
  {
    code: 'WL',
    name: 'Warangal',
    state: 'Telangana',
    coords: { lat: 17.9689, lng: 79.5941 },
    platforms: 3,
    transfer: {
      baseWalkMinutes: 7,
      platformKnownExtraMinutes: 2,
      platformUnknownExtraMinutes: 4,
      stepFreeExtraMinutes: 4,
      safetyMarginMinutes: 5,
      label: 'estimated',
      walkingRadiusMeters: 280,
      platformNotes: 'Compact junction with single central foot overbridge.',
    },
  },
  {
    code: 'KMT',
    name: 'Khammam',
    state: 'Telangana',
    coords: { lat: 17.2473, lng: 80.1514 },
    platforms: 3,
    transfer: {
      baseWalkMinutes: 6,
      platformKnownExtraMinutes: 2,
      platformUnknownExtraMinutes: 4,
      stepFreeExtraMinutes: 4,
      safetyMarginMinutes: 5,
      label: 'estimated',
      walkingRadiusMeters: 260,
      platformNotes: '3 platforms; ramps available near the main entrance.',
    },
  },
  {
    code: 'NLR',
    name: 'Nellore',
    state: 'Andhra Pradesh',
    coords: { lat: 14.4426, lng: 79.9865 },
    platforms: 4,
    transfer: {
      baseWalkMinutes: 8,
      platformKnownExtraMinutes: 2,
      platformUnknownExtraMinutes: 5,
      stepFreeExtraMinutes: 5,
      safetyMarginMinutes: 5,
      label: 'estimated',
      walkingRadiusMeters: 320,
      platformNotes: 'Mid-size station with elevators on PF 1–2.',
    },
  },
  {
    code: 'GDR',
    name: 'Gudur Jn',
    state: 'Andhra Pradesh',
    coords: { lat: 14.1494, lng: 79.8505 },
    platforms: 5,
    transfer: {
      baseWalkMinutes: 9,
      platformKnownExtraMinutes: 2,
      platformUnknownExtraMinutes: 6,
      stepFreeExtraMinutes: 5,
      safetyMarginMinutes: 5,
      label: 'estimated',
      walkingRadiusMeters: 350,
      platformNotes: 'Junction towards Tirupati and Chennai.',
    },
  },
  {
    code: 'VSKP',
    name: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    coords: { lat: 17.7215, lng: 83.2896 },
    platforms: 8,
    transfer: {
      baseWalkMinutes: 11,
      platformKnownExtraMinutes: 2,
      platformUnknownExtraMinutes: 7,
      stepFreeExtraMinutes: 5,
      safetyMarginMinutes: 5,
      label: 'estimated',
      walkingRadiusMeters: 440,
      platformNotes: 'Terminal/reversal junction; allow extra buffer for coaches.',
    },
  },
];

export const STATION_BY_CODE: Record<string, Station> = Object.fromEntries(
  SEED_STATIONS.map((s) => [s.code, s]),
);

/**
 * Curved railway-like corridor coordinates for smoother Leaflet rendering
 * between key seeded stations.
 */
export const ROUTE_SEGMENTS: Record<string, Coordinates[]> = {
  'SC->BZA': [
    { lat: 17.4344, lng: 78.5013 }, // Secunderabad
    { lat: 17.48, lng: 78.93 },   // Bhongir
    { lat: 17.72, lng: 79.16 },   // Jangaon
    { lat: 17.9689, lng: 79.5941 }, // Warangal
    { lat: 17.61, lng: 79.91 },   // Mahabubabad
    { lat: 17.2473, lng: 80.1514 }, // Khammam
    { lat: 16.92, lng: 80.34 },   // Madhira
    { lat: 16.65, lng: 80.52 },   // Kondapalli
    { lat: 16.5193, lng: 80.6198 }, // Vijayawada
  ],
  'BZA->MAS': [
    { lat: 16.5193, lng: 80.6198 }, // Vijayawada
    { lat: 16.24, lng: 80.64 },   // Tenali
    { lat: 15.83, lng: 80.35 },   // Chirala
    { lat: 15.505, lng: 80.049 }, // Ongole
    { lat: 14.92, lng: 79.99 },   // Kavali
    { lat: 14.4426, lng: 79.9865 }, // Nellore
    { lat: 14.1494, lng: 79.8505 }, // Gudur
    { lat: 13.70, lng: 80.03 },   // Sullurpeta
    { lat: 13.0827, lng: 80.2707 }, // Chennai Central
  ],
  'SC->WL': [
    { lat: 17.4344, lng: 78.5013 },
    { lat: 17.72, lng: 79.16 },
    { lat: 17.9689, lng: 79.5941 },
  ],
  'WL->BZA': [
    { lat: 17.9689, lng: 79.5941 },
    { lat: 17.2473, lng: 80.1514 },
    { lat: 16.5193, lng: 80.6198 },
  ],
};

export function getRoutePolyline(fromCode: string, toCode: string): Coordinates[] {
  const key = `${fromCode}->${toCode}`;
  if (ROUTE_SEGMENTS[key]) return ROUTE_SEGMENTS[key];
  const revKey = `${toCode}->${fromCode}`;
  if (ROUTE_SEGMENTS[revKey]) return [...ROUTE_SEGMENTS[revKey]].reverse();
  const from = STATION_BY_CODE[fromCode]?.coords ?? { lat: 17.4344, lng: 78.5013 };
  const to = STATION_BY_CODE[toCode]?.coords ?? { lat: 16.5193, lng: 80.6198 };
  const mid: Coordinates = {
    lat: (from.lat + to.lat) / 2 + 0.08,
    lng: (from.lng + to.lng) / 2,
  };
  return [from, mid, to];
}

export function interpolateAlongPolyline(points: Coordinates[], ratio: number): Coordinates {
  if (points.length === 0) return { lat: 16.5193, lng: 80.6198 };
  if (points.length === 1 || ratio <= 0) return points[0];
  if (ratio >= 1) return points[points.length - 1];

  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const dLat = points[i].lat - points[i - 1].lat;
    const dLng = points[i].lng - points[i - 1].lng;
    const len = Math.hypot(dLat, dLng);
    lengths.push(len);
    total += len;
  }

  let target = total * ratio;
  for (let i = 0; i < lengths.length; i++) {
    if (target <= lengths[i] || i === lengths.length - 1) {
      const segRatio = lengths[i] === 0 ? 0 : Math.min(1, Math.max(0, target / lengths[i]));
      return {
        lat: points[i].lat + (points[i + 1].lat - points[i].lat) * segRatio,
        lng: points[i].lng + (points[i + 1].lng - points[i].lng) * segRatio,
      };
    }
    target -= lengths[i];
  }
  return points[points.length - 1];
}

export const INTERMEDIATE_STATIONS_SC_BZA = [
  { ratio: 0.0, name: 'Secunderabad Jn' },
  { ratio: 0.16, name: 'Bhongir' },
  { ratio: 0.28, name: 'Jangaon' },
  { ratio: 0.42, name: 'Warangal' },
  { ratio: 0.58, name: 'Mahabubabad' },
  { ratio: 0.72, name: 'Khammam' },
  { ratio: 0.84, name: 'Madhira' },
  { ratio: 0.94, name: 'Kondapalli' },
  { ratio: 1.0, name: 'Vijayawada Jn' },
];

export function stationNameAtRatio(fromCode: string, toCode: string, ratio: number): string {
  if (fromCode === 'SC' && toCode === 'BZA') {
    for (let i = INTERMEDIATE_STATIONS_SC_BZA.length - 1; i >= 0; i--) {
      if (ratio >= INTERMEDIATE_STATIONS_SC_BZA[i].ratio - 0.04) {
        return INTERMEDIATE_STATIONS_SC_BZA[i].name;
      }
    }
    return 'Secunderabad Jn';
  }
  if (ratio <= 0.1) return STATION_BY_CODE[fromCode]?.name ?? fromCode;
  if (ratio >= 0.95) return STATION_BY_CODE[toCode]?.name ?? toCode;
  return `En route to ${STATION_BY_CODE[toCode]?.name ?? toCode}`;
}

/**
 * Seeded simulated train timetable used for journey setup search and
 * the alternatives engine. Every item is labelled SIMULATED in responses.
 */
export const SEED_TRAINS: ScheduledTrainOption[] = [
  // SC -> BZA (Train A options)
  {
    trainNo: '12728',
    trainName: 'Godavari Express',
    fromCode: 'SC',
    toCode: 'BZA',
    departureIst: '12:20',
    arrivalIst: '18:00',
    platform: '1',
    typicalReliability: 'high',
    notes: 'Demo hero train A',
  },
  {
    trainNo: '12704',
    trainName: 'Falaknuma Express',
    fromCode: 'SC',
    toCode: 'BZA',
    departureIst: '15:55',
    arrivalIst: '21:20',
    platform: '4',
    typicalReliability: 'high',
  },
  {
    trainNo: '12714',
    trainName: 'Satavahana Express',
    fromCode: 'SC',
    toCode: 'BZA',
    departureIst: '06:25',
    arrivalIst: '11:45',
    platform: '1',
    typicalReliability: 'high',
  },
  {
    trainNo: '17016',
    trainName: 'Visakha Express',
    fromCode: 'SC',
    toCode: 'BZA',
    departureIst: '16:50',
    arrivalIst: '22:45',
    platform: '7',
    typicalReliability: 'moderate',
  },

  // BZA -> MAS (Train B & Alternatives — morning, midday & evening coverage so 8h window is always rich)
  {
    trainNo: '12622',
    trainName: 'Tamil Nadu Express',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '18:45',
    arrivalIst: '01:05',
    dayOffset: 1,
    platform: '4',
    typicalReliability: 'high',
    notes: 'Demo hero train B',
  },
  {
    trainNo: '12839',
    trainName: 'Howrah–Chennai Mail',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '19:35',
    arrivalIst: '02:35',
    dayOffset: 1,
    platform: '6',
    typicalReliability: 'moderate',
  },
  {
    trainNo: '12711',
    trainName: 'Pinakini Express',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '20:15',
    arrivalIst: '02:50',
    dayOffset: 1,
    platform: '1',
    typicalReliability: 'high',
  },
  {
    trainNo: '12604',
    trainName: 'Charminar Superfast',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '21:10',
    arrivalIst: '04:05',
    dayOffset: 1,
    platform: '3',
    typicalReliability: 'high',
  },
  {
    trainNo: '12655',
    trainName: 'Navajeevan Express',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '22:40',
    arrivalIst: '05:25',
    dayOffset: 1,
    platform: '4',
    typicalReliability: 'moderate',
  },
  {
    trainNo: '22644',
    trainName: 'Patna–Ernakulam SF',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '23:55',
    arrivalIst: '06:50',
    dayOffset: 1,
    platform: '2',
    typicalReliability: 'moderate',
  },
  {
    trainNo: '12841',
    trainName: 'Coromandel Express',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '00:55',
    arrivalIst: '07:15',
    dayOffset: 1,
    platform: '5',
    typicalReliability: 'high',
  },
  {
    trainNo: '12616',
    trainName: 'Grand Trunk Express',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '06:10',
    arrivalIst: '12:55',
    platform: '2',
    typicalReliability: 'high',
  },
  {
    trainNo: '12712',
    trainName: 'Pinakini SF Express',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '09:40',
    arrivalIst: '16:15',
    platform: '1',
    typicalReliability: 'high',
  },
  {
    trainNo: '12670',
    trainName: 'Ganga Kaveri Express',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '11:25',
    arrivalIst: '18:05',
    platform: '5',
    typicalReliability: 'moderate',
  },
  {
    trainNo: '12842',
    trainName: 'Coromandel Day SF',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '12:50',
    arrivalIst: '19:10',
    platform: '4',
    typicalReliability: 'high',
  },
  {
    trainNo: '12656',
    trainName: 'Navajeevan Link SF',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '14:35',
    arrivalIst: '21:15',
    platform: '3',
    typicalReliability: 'moderate',
  },
  {
    trainNo: '12621',
    trainName: 'Chennai Mail Express',
    fromCode: 'BZA',
    toCode: 'MAS',
    departureIst: '16:20',
    arrivalIst: '22:55',
    platform: '6',
    typicalReliability: 'high',
  },

  // Extra corridor options (SC -> WL, WL -> BZA, BZA -> NLR)
  {
    trainNo: '12724',
    trainName: 'Telangana Express',
    fromCode: 'SC',
    toCode: 'WL',
    departureIst: '06:00',
    arrivalIst: '08:15',
    platform: '2',
    typicalReliability: 'high',
  },
  {
    trainNo: '12603',
    trainName: 'Chennai–Hyderabad SF',
    fromCode: 'WL',
    toCode: 'BZA',
    departureIst: '09:05',
    arrivalIst: '12:25',
    platform: '1',
    typicalReliability: 'high',
  },
  {
    trainNo: '12760',
    trainName: 'Charminar Express',
    fromCode: 'BZA',
    toCode: 'NLR',
    departureIst: '19:45',
    arrivalIst: '23:25',
    platform: '3',
    typicalReliability: 'high',
  },
];

export const SIMULATION_SCENARIOS: SimulationScenarioMeta[] = [
  {
    id: 'creeping_delay',
    name: 'Creeping delay',
    tagline: 'Hero demo',
    description:
      'Train A starts 5m late (SAFE, clear dawn), climbs to 35m late (AT_RISK, rising haze), then 45m+ late (CRITICAL, red-amber signal & alternatives).',
    expectedOutcome: 'SAFE → AT_RISK → CRITICAL',
    isHero: true,
  },
  {
    id: 'on_time',
    name: 'On time',
    tagline: 'Clear morning',
    description: 'Train A runs within 0–3 minutes of schedule with known platforms and fresh GPS updates.',
    expectedOutcome: 'SAFE · High confidence',
  },
  {
    id: 'major_delay',
    name: 'Major delay',
    tagline: 'Immediate miss',
    description: 'Train A hits a 55-minute delay immediately, putting best-case buffer below zero.',
    expectedOutcome: 'CRITICAL · Urgent action card',
  },
  {
    id: 'delay_recovery',
    name: 'Delay recovery',
    tagline: 'Hysteresis test',
    description: 'Train A starts 32 minutes late (AT_RISK) and steadily makes up time back down to 6 minutes late.',
    expectedOutcome: 'AT_RISK → SAFE (after 2 evals + 3m dead band)',
  },
  {
    id: 'platform_change',
    name: 'Platform change',
    tagline: 'Far platform jump',
    description: 'Train B switches unexpectedly from PF 1 to PF 10, expanding walk time across the junction.',
    expectedOutcome: 'Platform-change alert if range shifts ≥ 3m',
  },
  {
    id: 'missing_platform',
    name: 'Missing platform',
    tagline: 'Wider transfer uncertainty',
    description: 'Interchange platform becomes unannounced, adding +8m worst-case transfer time and −15 confidence.',
    expectedOutcome: 'Thicker fog · Transfer 12–20m',
  },
  {
    id: 'stale_feed',
    name: 'Stale feed',
    tagline: 'No false reassurance',
    description: 'Live feed freezes and update age crosses 10 minutes while Train A is within 90 minutes of arrival.',
    expectedOutcome: 'INSUFFICIENT_DATA · Dense fog',
  },
  {
    id: 'duplicate_conflict',
    name: 'Duplicate & conflict',
    tagline: 'Ingestion hygiene',
    description: 'Alternates duplicate update IDs (ignored) and conflicting delay claims (newer timestamp wins, conflict logged).',
    expectedOutcome: 'Deduped & conflict recorded',
  },
  {
    id: 'provider_outage',
    name: 'Provider outage',
    tagline: 'Missing signal',
    description: 'Upstream provider returns no estimated arrival and drops reliability score.',
    expectedOutcome: 'INSUFFICIENT_DATA · Can’t see the train',
  },
];

export const DEMO_JOURNEY_ID = 'journey-demo-sc-bza-mas';

/**
 * Builds the hero demo journey anchored relative to `nowUtc` so that
 * whenever a judge opens the app, Train B departs in 70 minutes and
 * Train A is scheduled to arrive in 25 minutes (45m nominal interchange window,
 * matching PRD Section 3 & 8.6 worked example geometry).
 */
export function buildDemoJourney(nowUtc: string): Journey {
  const trainBDep = addMinutesUtc(nowUtc, 70);
  const trainAArr = addMinutesUtc(trainBDep, -45); // e.g., 18:00 when Train B is 18:45
  const trainADep = addMinutesUtc(trainAArr, -340); // 5h40m run from SC -> BZA
  const trainBArr = addMinutesUtc(trainBDep, 380);  // 6h20m run from BZA -> MAS

  return {
    id: DEMO_JOURNEY_ID,
    userId: 'demo-user',
    trainA: {
      trainNo: '12728',
      trainName: 'Godavari Express',
      fromCode: 'SC',
      toCode: 'BZA',
      scheduledDepartureUtc: trainADep,
      scheduledArrivalUtc: trainAArr,
      platform: '1',
    },
    trainB: {
      trainNo: '12622',
      trainName: 'Tamil Nadu Express',
      fromCode: 'BZA',
      toCode: 'MAS',
      scheduledDepartureUtc: trainBDep,
      scheduledArrivalUtc: trainBArr,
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
    createdAtUtc: addMinutesUtc(nowUtc, -120),
    updatedAtUtc: nowUtc,
  };
}
