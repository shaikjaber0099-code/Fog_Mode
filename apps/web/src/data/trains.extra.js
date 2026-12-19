// SIMULATED multi-corridor train catalog (65+ trains, seeded PRNG).
// Additive only: source: "simulated". Existing trains (12728, 12622, etc.) win on collision.

import { EXTRA_EDGES, EXTRA_STATIONS, STATION_META_SUPPLEMENTS } from './network.extra.js';

export const DEFAULT_EXTRA_SEED = 20261219;

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS_EX_TUE = ['Mon', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS_EX_FRI = ['Mon', 'Tue', 'Wed', 'Thu', 'Sat', 'Sun'];

const TYPE_COLORS = {
  'Vande Bharat': '#2563EB',
  Superfast: '#0F766E',
  Express: '#B45309',
  Intercity: '#7C3AED',
  Passenger: '#475569',
  Freight: '#6B7280',
};

const TYPE_CLASSES = {
  'Vande Bharat': ['CC', '1A'],
  Superfast: ['1A', '2A', '3A', 'SL'],
  Express: ['2A', '3A', 'SL', '2S'],
  Intercity: ['CC', '2S'],
  Passenger: ['2S'],
  Freight: [],
};

const FOG_MAP = Object.fromEntries([
  ...Object.entries(STATION_META_SUPPLEMENTS).map(([k, v]) => [k, v.fogSensitivity]),
  ...EXTRA_STATIONS.map((s) => [s.code, s.fogSensitivity]),
]);

const EDGE_TIME_MAP = new Map();
for (const e of EXTRA_EDGES) {
  EDGE_TIME_MAP.set(`${e.from}|${e.to}`, { minutes: e.minutes, distanceKm: e.distanceKm });
  EDGE_TIME_MAP.set(`${e.to}|${e.from}`, { minutes: e.minutes, distanceKm: e.distanceKm });
}

export function createSeededRng(seed = DEFAULT_EXTRA_SEED) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function segmentInfo(from, to) {
  const direct = EDGE_TIME_MAP.get(`${from}|${to}`);
  if (direct) return direct;
  // Reasonable fallback when skipping intermediate stations
  return { minutes: 95, distanceKm: 110 };
}

function buildTrain(spec, rng) {
  const {
    number,
    name,
    type,
    direction,
    stops,
    startMin,
    daysOfRun = ALL_DAYS,
    classes,
    speedFactor = 1,
    haltOverride,
  } = spec;

  const builtStops = [];
  let absMin = startMin;
  let totalDist = 0;
  let cumDelay = Math.round(rng() * (type === 'Vande Bharat' ? 3 : type === 'Passenger' ? 12 : 8));

  for (let i = 0; i < stops.length; i++) {
    const code = stops[i];
    if (i > 0) {
      const seg = segmentInfo(stops[i - 1], code);
      absMin += Math.round(seg.minutes * speedFactor);
      totalDist += seg.distanceKm;
      const fog = FOG_MAP[code] ?? 0.2;
      // Delay grows along route, sharper in fog-sensitive zones
      const growth = type === 'Vande Bharat' ? 0.5 : type === 'Freight' ? 4.5 : type === 'Passenger' ? 2.8 : 1.7;
      cumDelay += Math.round(rng() * (growth + fog * 6.5));
    }

    const isOrigin = i === 0;
    const isDest = i === stops.length - 1;
    const haltMin = isOrigin || isDest
      ? 0
      : haltOverride ?? (type === 'Vande Bharat' ? 2 : type === 'Superfast' ? 5 : type === 'Passenger' ? 4 : type === 'Freight' ? 12 : 6);

    const arrivalAbs = absMin;
    const departureAbs = isDest ? arrivalAbs : arrivalAbs + haltMin;
    if (!isDest) absMin = departureAbs;

    builtStops.push({
      stationCode: code,
      arrivalMin: arrivalAbs % 1440,
      departureMin: departureAbs % 1440,
      arrivalAbsMin: arrivalAbs,
      departureAbsMin: departureAbs,
      dayOffset: Math.floor(arrivalAbs / 1440),
      haltMin,
      distanceKm: totalDist,
      baseDelayMin: Math.min(95, cumDelay),
      isOrigin,
      isTerminating: isDest,
      platform: null, // assigned by platforms.extra.js
    });
  }

  return {
    number,
    name,
    type,
    direction,
    fromCode: stops[0],
    toCode: stops[stops.length - 1],
    daysOfRun,
    classes: classes ?? TYPE_CLASSES[type] ?? ['3A', 'SL'],
    color: TYPE_COLORS[type] ?? '#0F766E',
    stops: builtStops,
    totalDistanceKm: totalDist,
    totalDurationMin: builtStops[builtStops.length - 1].arrivalAbsMin - builtStops[0].departureAbsMin,
    source: 'simulated',
  };
}

// Route templates (both fast skipping stops and slow stopping everywhere)
const HYD_NDLS_FAST = ['SC', 'KZJ', 'BPQ', 'NGP', 'ET', 'BPL', 'JHS', 'GWL', 'AGC', 'NZM', 'NDLS'];
const NDLS_HYD_FAST = [...HYD_NDLS_FAST].reverse();
const HYD_NDLS_RAJ = ['SC', 'BPQ', 'NGP', 'BPL', 'JHS', 'NZM', 'NDLS'];
const NDLS_HYD_RAJ = [...HYD_NDLS_RAJ].reverse();
const MAS_NDLS_FAST = ['MAS', 'GDR', 'NLR', 'OGL', 'BZA', 'KMT', 'WL', 'BPQ', 'NGP', 'BPL', 'JHS', 'GWL', 'AGC', 'MTJ', 'NZM', 'NDLS'];
const NDLS_MAS_FAST = [...MAS_NDLS_FAST].reverse();
const VSKP_NDLS_AP = ['VSKP', 'RJY', 'BZA', 'KMT', 'WL', 'BPQ', 'NGP', 'ET', 'BPL', 'JHS', 'GWL', 'AGC', 'NZM', 'NDLS'];
const NDLS_VSKP_AP = [...VSKP_NDLS_AP].reverse();
const HYD_MAS_EXP = ['SC', 'KZJ', 'WL', 'KMT', 'BZA', 'TEL', 'OGL', 'NLR', 'GDR', 'MAS'];
const MAS_HYD_EXP = [...HYD_MAS_EXP].reverse();
const BZA_VSKP = ['BZA', 'RJY', 'VSKP'];
const VSKP_BZA = [...BZA_VSKP].reverse();
const BZA_MAS_LOCAL = ['BZA', 'TEL', 'OGL', 'NLR', 'GDR', 'MAS'];
const MAS_BZA_LOCAL = [...BZA_MAS_LOCAL].reverse();
const BZA_SBC = ['BZA', 'TEL', 'OGL', 'NLR', 'GDR', 'RU', 'SBC'];
const SBC_BZA = [...BZA_SBC].reverse();
const KCG_SBC = ['KCG', 'SBC'];
const NDLS_LKO = ['NDLS', 'CNB', 'LKO'];
const LKO_NDLS = [...NDLS_LKO].reverse();
const NDLS_BSB = ['NDLS', 'CNB', 'PRYJ', 'BSB'];
const BSB_NDLS = [...NDLS_BSB].reverse();
const NDLS_PNBE = ['NDLS', 'CNB', 'PRYJ', 'BSB', 'PNBE'];
const PNBE_NDLS = [...NDLS_PNBE].reverse();
const ANVT_PNBE = ['ANVT', 'CNB', 'PRYJ', 'PNBE'];
const PNBE_ANVT = [...ANVT_PNBE].reverse();
const NDLS_ASR = ['NDLS', 'UMB', 'LDH', 'ASR'];
const ASR_NDLS = [...NDLS_ASR].reverse();
const NDLS_CDG = ['NDLS', 'UMB', 'CDG'];
const CDG_NDLS = [...NDLS_CDG].reverse();
const NDLS_JP = ['NDLS', 'JP'];
const JP_NDLS = ['JP', 'NDLS'];
const NDLS_BPL = ['NDLS', 'NZM', 'MTJ', 'AGC', 'GWL', 'JHS', 'BPL'];
const BPL_NDLS = [...NDLS_BPL].reverse();
const NDLS_AGC = ['NDLS', 'NZM', 'MTJ', 'AGC'];
const AGC_NDLS = [...NDLS_AGC].reverse();
const NGP_JHS = ['NGP', 'ET', 'BPL', 'JHS'];
const JHS_NGP = [...NGP_JHS].reverse();
const JHS_CNB_LKO = ['JHS', 'CNB', 'LKO'];
const LKO_CNB_JHS = [...JHS_CNB_LKO].reverse();
const CNB_BSB = ['CNB', 'PRYJ', 'BSB'];
const BSB_CNB = [...CNB_BSB].reverse();
const BZA_GNT = ['BZA', 'TEL', 'GNT'];
const GNT_BZA = [...BZA_GNT].reverse();
const SC_BZA_LOCAL = ['SC', 'KZJ', 'WL', 'KMT', 'BZA'];
const BZA_SC_LOCAL = [...SC_BZA_LOCAL].reverse();

const TRAIN_SPECS = [
  // Hyderabad - Delhi
  { number: '12723', name: 'Telangana Express', type: 'Superfast', direction: 'up', stops: HYD_NDLS_FAST, startMin: 6 * 60 + 25, speedFactor: 0.92 },
  { number: '12721', name: 'Dakshin Express', type: 'Superfast', direction: 'up', stops: HYD_NDLS_FAST, startMin: 22 * 60 + 40, speedFactor: 1.0 },
  { number: '12722', name: 'Dakshin Express', type: 'Superfast', direction: 'down', stops: NDLS_HYD_FAST, startMin: 22 * 60 + 50, speedFactor: 1.0 },
  { number: '12437', name: 'Secunderabad Rajdhani', type: 'Superfast', direction: 'up', stops: HYD_NDLS_RAJ, startMin: 12 * 60 + 50, classes: ['1A', '2A', '3A'], speedFactor: 0.78 },
  { number: '12438', name: 'Hazrat Nizamuddin Rajdhani', type: 'Superfast', direction: 'down', stops: NDLS_HYD_RAJ, startMin: 15 * 60 + 35, classes: ['1A', '2A', '3A'], speedFactor: 0.78 },
  { number: '20805', name: 'Andhra Pradesh Express', type: 'Superfast', direction: 'up', stops: VSKP_NDLS_AP, startMin: 22 * 60 + 0, speedFactor: 0.9 },
  { number: '20806', name: 'Andhra Pradesh Express', type: 'Superfast', direction: 'down', stops: NDLS_VSKP_AP, startMin: 20 * 60 + 0, speedFactor: 0.9 },
  { number: '12707', name: 'AP Sampark Kranti', type: 'Superfast', direction: 'up', stops: ['TPTY', 'RU', 'GDR', 'NLR', 'OGL', 'BZA', 'KZJ', 'BPQ', 'NGP', 'BPL', 'JHS', 'NZM', 'NDLS'], startMin: 5 * 60 + 40, daysOfRun: WEEKDAYS_EX_TUE, speedFactor: 0.92 },
  { number: '12708', name: 'AP Sampark Kranti', type: 'Superfast', direction: 'down', stops: ['NDLS', 'NZM', 'JHS', 'BPL', 'NGP', 'BPQ', 'KZJ', 'BZA', 'OGL', 'NLR', 'GDR', 'RU', 'TPTY'], startMin: 7 * 60 + 10, daysOfRun: WEEKDAYS_EX_FRI, speedFactor: 0.92 },

  // Chennai - Delhi
  { number: '12615', name: 'Grand Trunk Express', type: 'Superfast', direction: 'up', stops: MAS_NDLS_FAST, startMin: 18 * 60 + 50, speedFactor: 0.96 },
  { number: '22616', name: 'Grand Trunk Express (SF)', type: 'Superfast', direction: 'down', stops: NDLS_MAS_FAST, startMin: 16 * 60 + 10, speedFactor: 0.96 },
  { number: '12269', name: 'Chennai Duronto', type: 'Superfast', direction: 'up', stops: ['MAS', 'BZA', 'BPQ', 'NGP', 'BPL', 'JHS', 'NZM', 'NDLS'], startMin: 6 * 60 + 40, classes: ['1A', '2A', '3A'], speedFactor: 0.75 },
  { number: '12270', name: 'Nizamuddin Duronto', type: 'Superfast', direction: 'down', stops: ['NDLS', 'NZM', 'JHS', 'BPL', 'NGP', 'BPQ', 'BZA', 'MAS'], startMin: 15 * 60 + 55, classes: ['1A', '2A', '3A'], speedFactor: 0.75 },
  { number: '22801', name: 'Tamil Coast SF', type: 'Superfast', direction: 'up', stops: MAS_NDLS_FAST, startMin: 11 * 60 + 20, speedFactor: 0.95 },
  { number: '22802', name: 'Delhi Deccan SF', type: 'Superfast', direction: 'down', stops: NDLS_MAS_FAST, startMin: 9 * 60 + 30, speedFactor: 0.95 },

  // Hyderabad - Chennai & South/East network
  { number: '12759', name: 'Charminar Express', type: 'Superfast', direction: 'down', stops: HYD_MAS_EXP, startMin: 18 * 60 + 25, speedFactor: 0.95 },
  { number: '12790', name: 'Hyderabad Chennai Express', type: 'Express', direction: 'up', stops: MAS_HYD_EXP, startMin: 16 * 60 + 40, speedFactor: 1.0 },
  { number: '12713', name: 'Satavahana Express', type: 'Intercity', direction: 'down', stops: BZA_SC_LOCAL, startMin: 6 * 60 + 10, speedFactor: 0.88 },
  { number: '17201', name: 'Golconda Express', type: 'Express', direction: 'up', stops: ['GNT', 'TEL', 'BZA', 'KMT', 'WL', 'KZJ', 'SC'], startMin: 5 * 60 + 45, speedFactor: 1.06 },
  { number: '17202', name: 'Golconda Express', type: 'Express', direction: 'down', stops: ['SC', 'KZJ', 'WL', 'KMT', 'BZA', 'TEL', 'GNT'], startMin: 13 * 60 + 5, speedFactor: 1.06 },
  { number: '20701', name: 'SC-VSKP Vande Bharat', type: 'Vande Bharat', direction: 'down', stops: ['SC', 'WL', 'KMT', 'BZA', 'RJY', 'VSKP'], startMin: 5 * 60 + 5, speedFactor: 0.72 },
  { number: '20702', name: 'VSKP-SC Vande Bharat', type: 'Vande Bharat', direction: 'up', stops: ['VSKP', 'RJY', 'BZA', 'KMT', 'WL', 'SC'], startMin: 14 * 60 + 30, speedFactor: 0.72 },
  { number: '17239', name: 'Simhadri Express', type: 'Express', direction: 'up', stops: ['GNT', 'TEL', 'BZA', 'RJY', 'VSKP'], startMin: 8 * 60 + 15, speedFactor: 1.04 },
  { number: '17240', name: 'Simhadri Express', type: 'Express', direction: 'down', stops: ['VSKP', 'RJY', 'BZA', 'TEL', 'GNT'], startMin: 7 * 60 + 10, speedFactor: 1.04 },
  { number: '12805', name: 'Janmabhoomi Express', type: 'Superfast', direction: 'down', stops: ['VSKP', 'RJY', 'BZA', 'GNT', 'SC'], startMin: 6 * 60 + 20, speedFactor: 0.94 },
  { number: '12806', name: 'Janmabhoomi Express', type: 'Superfast', direction: 'up', stops: ['SC', 'GNT', 'BZA', 'RJY', 'VSKP'], startMin: 7 * 60 + 10, speedFactor: 0.94 },
  { number: '12785', name: 'Kacheguda Bengaluru Exp', type: 'Superfast', direction: 'down', stops: KCG_SBC, startMin: 19 * 60 + 5, speedFactor: 0.92 },
  { number: '12786', name: 'Bengaluru Kacheguda Exp', type: 'Superfast', direction: 'up', stops: SBC_BZA, startMin: 18 * 60 + 20, speedFactor: 0.92 },
  { number: '17487', name: 'Tirumala Express', type: 'Express', direction: 'down', stops: ['VSKP', 'RJY', 'BZA', 'OGL', 'NLR', 'GDR', 'RU', 'TPTY'], startMin: 14 * 60 + 0, speedFactor: 1.02 },
  { number: '17488', name: 'Tirumala Express', type: 'Express', direction: 'up', stops: ['TPTY', 'RU', 'GDR', 'NLR', 'OGL', 'BZA', 'RJY', 'VSKP'], startMin: 15 * 60 + 30, speedFactor: 1.02 },
  { number: '12609', name: 'Chennai Bengaluru SF', type: 'Intercity', direction: 'down', stops: ['MAS', 'SBC'], startMin: 13 * 60 + 40, speedFactor: 0.9 },
  { number: '12610', name: 'Bengaluru Chennai SF', type: 'Intercity', direction: 'up', stops: ['SBC', 'MAS'], startMin: 8 * 60 + 0, speedFactor: 0.9 },
  { number: '12635', name: 'Egmore Intercity', type: 'Intercity', direction: 'down', stops: ['GDR', 'MAS', 'MS'], startMin: 10 * 60 + 20, speedFactor: 0.92 },
  { number: '12755', name: 'Coastal Express', type: 'Express', direction: 'up', stops: BZA_MAS_LOCAL, startMin: 17 * 60 + 35, speedFactor: 1.02 },
  { number: '12756', name: 'Coastal Express', type: 'Express', direction: 'down', stops: MAS_BZA_LOCAL, startMin: 16 * 60 + 15, speedFactor: 1.02 },
  { number: '12737', name: 'Gautami Express', type: 'Superfast', direction: 'up', stops: ['RJY', 'BZA', 'KMT', 'WL', 'KZJ', 'SC'], startMin: 21 * 60 + 15, speedFactor: 0.94 },
  { number: '12738', name: 'Gautami Express', type: 'Superfast', direction: 'down', stops: ['SC', 'KZJ', 'WL', 'KMT', 'BZA', 'RJY'], startMin: 21 * 60 + 5, speedFactor: 0.94 },
  { number: '17211', name: 'Kondaveedu Express', type: 'Express', direction: 'up', stops: BZA_GNT, startMin: 15 * 60 + 15, speedFactor: 1.0 },
  { number: '17212', name: 'Kondaveedu Express', type: 'Express', direction: 'down', stops: GNT_BZA, startMin: 11 * 60 + 30, speedFactor: 1.0 },
  { number: '12775', name: 'Cocanada Express', type: 'Superfast', direction: 'up', stops: BZA_SC_LOCAL, startMin: 19 * 60 + 40, speedFactor: 0.96 },
  { number: '12776', name: 'Cocanada Express', type: 'Superfast', direction: 'down', stops: SC_BZA_LOCAL, startMin: 17 * 60 + 45, speedFactor: 0.96 },
  { number: '12757', name: 'BZA SBC Superfast', type: 'Superfast', direction: 'down', stops: BZA_SBC, startMin: 16 * 60 + 55, speedFactor: 0.94 },
  { number: '12758', name: 'SBC BZA Superfast', type: 'Superfast', direction: 'up', stops: SBC_BZA, startMin: 13 * 60 + 20, speedFactor: 0.94 },
  { number: '17247', name: 'BZA VSKP Link Exp', type: 'Express', direction: 'up', stops: BZA_VSKP, startMin: 19 * 60 + 20, speedFactor: 1.0 },
  { number: '17248', name: 'VSKP BZA Link Exp', type: 'Express', direction: 'down', stops: VSKP_BZA, startMin: 17 * 60 + 50, speedFactor: 1.0 },

  // Delhi - Lucknow / Kanpur / Varanasi / Patna
  { number: '22435', name: 'Varanasi Vande Bharat', type: 'Vande Bharat', direction: 'up', stops: BSB_NDLS, startMin: 15 * 60 + 0, speedFactor: 0.72 },
  { number: '22436', name: 'Varanasi Vande Bharat', type: 'Vande Bharat', direction: 'down', stops: NDLS_BSB, startMin: 6 * 60 + 0, speedFactor: 0.72 },
  { number: '12003', name: 'Lucknow Shatabdi', type: 'Intercity', direction: 'down', stops: NDLS_LKO, startMin: 6 * 60 + 10, classes: ['CC', '1A'], speedFactor: 0.8 },
  { number: '12004', name: 'Lucknow Shatabdi', type: 'Intercity', direction: 'up', stops: LKO_NDLS, startMin: 15 * 60 + 35, classes: ['CC', '1A'], speedFactor: 0.8 },
  { number: '12419', name: 'Gomti Express', type: 'Superfast', direction: 'up', stops: LKO_NDLS, startMin: 5 * 60 + 45, speedFactor: 0.96 },
  { number: '12420', name: 'Gomti Express', type: 'Superfast', direction: 'down', stops: NDLS_LKO, startMin: 12 * 60 + 20, speedFactor: 0.96 },
  { number: '12417', name: 'Prayagraj Express', type: 'Superfast', direction: 'up', stops: ['PRYJ', 'CNB', 'NDLS'], startMin: 22 * 60 + 10, speedFactor: 0.92 },
  { number: '12418', name: 'Prayagraj Express', type: 'Superfast', direction: 'down', stops: ['NDLS', 'CNB', 'PRYJ'], startMin: 22 * 60 + 10, speedFactor: 0.92 },
  { number: '12393', name: 'Sampoorna Kranti Exp', type: 'Superfast', direction: 'up', stops: PNBE_NDLS, startMin: 19 * 60 + 25, speedFactor: 0.88 },
  { number: '12394', name: 'Sampoorna Kranti Exp', type: 'Superfast', direction: 'down', stops: NDLS_PNBE, startMin: 17 * 60 + 30, speedFactor: 0.88 },
  { number: '12367', name: 'Vikramshila Express', type: 'Superfast', direction: 'up', stops: PNBE_ANVT, startMin: 16 * 60 + 55, speedFactor: 0.94 },
  { number: '12368', name: 'Vikramshila Express', type: 'Superfast', direction: 'down', stops: ANVT_PNBE, startMin: 13 * 60 + 15, speedFactor: 0.94 },
  { number: '12559', name: 'Shiv Ganga Express', type: 'Superfast', direction: 'up', stops: BSB_NDLS, startMin: 22 * 60 + 15, speedFactor: 0.9 },
  { number: '12560', name: 'Shiv Ganga Express', type: 'Superfast', direction: 'down', stops: NDLS_BSB, startMin: 20 * 60 + 5, speedFactor: 0.9 },
  { number: '12561', name: 'Swatantrata Senani Exp', type: 'Superfast', direction: 'up', stops: ['PNBE', 'BSB', 'PRYJ', 'CNB', 'NDLS'], startMin: 21 * 60 + 5, speedFactor: 0.96 },
  { number: '12562', name: 'Swatantrata Senani Exp', type: 'Superfast', direction: 'down', stops: ['NDLS', 'CNB', 'PRYJ', 'BSB', 'PNBE'], startMin: 21 * 60 + 15, speedFactor: 0.96 },
  { number: '20801', name: 'Magadh Express', type: 'Superfast', direction: 'up', stops: PNBE_NDLS, startMin: 17 * 60 + 40, speedFactor: 0.96 },
  { number: '20802', name: 'Magadh Express', type: 'Superfast', direction: 'down', stops: NDLS_PNBE, startMin: 21 * 60 + 5, speedFactor: 0.96 },
  { number: '12451', name: 'Shram Shakti Express', type: 'Superfast', direction: 'up', stops: ['CNB', 'NDLS'], startMin: 23 * 60 + 55, speedFactor: 0.88 },
  { number: '12452', name: 'Shram Shakti Express', type: 'Superfast', direction: 'down', stops: ['NDLS', 'CNB'], startMin: 23 * 60 + 55, speedFactor: 0.88 },
  { number: '12391', name: 'Shramjeevi Express', type: 'Superfast', direction: 'up', stops: ['PNBE', 'BSB', 'LKO', 'CNB', 'NDLS'], startMin: 10 * 60 + 30, speedFactor: 0.98 },
  { number: '12392', name: 'Shramjeevi Express', type: 'Superfast', direction: 'down', stops: ['NDLS', 'CNB', 'LKO', 'BSB', 'PNBE'], startMin: 13 * 60 + 10, speedFactor: 0.98 },
  { number: '14217', name: 'Unchahar Express', type: 'Express', direction: 'up', stops: ['PRYJ', 'CNB', 'LKO', 'NDLS', 'UMB', 'CDG'], startMin: 14 * 60 + 0, speedFactor: 1.05 },

  // Delhi - Amritsar / Chandigarh / Jaipur / Bhopal / Agra
  { number: '12029', name: 'Swarna Shatabdi', type: 'Intercity', direction: 'down', stops: NDLS_ASR, startMin: 7 * 60 + 20, classes: ['CC', '1A'], speedFactor: 0.8 },
  { number: '12030', name: 'Swarna Shatabdi', type: 'Intercity', direction: 'up', stops: ASR_NDLS, startMin: 16 * 60 + 50, classes: ['CC', '1A'], speedFactor: 0.8 },
  { number: '12497', name: 'Shan-e-Punjab Exp', type: 'Superfast', direction: 'down', stops: NDLS_ASR, startMin: 6 * 60 + 40, speedFactor: 0.94 },
  { number: '12498', name: 'Shan-e-Punjab Exp', type: 'Superfast', direction: 'up', stops: ASR_NDLS, startMin: 15 * 60 + 10, speedFactor: 0.94 },
  { number: '12011', name: 'Kalka Shatabdi', type: 'Intercity', direction: 'down', stops: NDLS_CDG, startMin: 7 * 60 + 40, classes: ['CC', '1A'], speedFactor: 0.82 },
  { number: '12012', name: 'Kalka Shatabdi', type: 'Intercity', direction: 'up', stops: CDG_NDLS, startMin: 18 * 60 + 20, classes: ['CC', '1A'], speedFactor: 0.82 },
  { number: '12005', name: 'Chandigarh Shatabdi', type: 'Intercity', direction: 'down', stops: NDLS_CDG, startMin: 17 * 60 + 15, classes: ['CC', '1A'], speedFactor: 0.82 },
  { number: '12006', name: 'Chandigarh Shatabdi', type: 'Intercity', direction: 'up', stops: CDG_NDLS, startMin: 6 * 60 + 53, classes: ['CC', '1A'], speedFactor: 0.82 },
  { number: '12015', name: 'Jaipur Shatabdi', type: 'Intercity', direction: 'down', stops: NDLS_JP, startMin: 6 * 60 + 10, classes: ['CC', '1A'], speedFactor: 0.82 },
  { number: '12016', name: 'Jaipur Shatabdi', type: 'Intercity', direction: 'up', stops: JP_NDLS, startMin: 17 * 60 + 50, classes: ['CC', '1A'], speedFactor: 0.82 },
  { number: '12985', name: 'Jaipur Double Decker', type: 'Intercity', direction: 'up', stops: JP_NDLS, startMin: 6 * 60 + 0, classes: ['CC', '2S'], speedFactor: 0.86 },
  { number: '12986', name: 'Jaipur Double Decker', type: 'Intercity', direction: 'down', stops: NDLS_JP, startMin: 17 * 60 + 35, classes: ['CC', '2S'], speedFactor: 0.86 },
  { number: '20171', name: 'Bhopal Vande Bharat', type: 'Vande Bharat', direction: 'up', stops: BPL_NDLS, startMin: 5 * 60 + 40, speedFactor: 0.72 },
  { number: '20172', name: 'Bhopal Vande Bharat', type: 'Vande Bharat', direction: 'down', stops: NDLS_BPL, startMin: 14 * 60 + 40, speedFactor: 0.72 },
  { number: '12001', name: 'Bhopal Shatabdi', type: 'Intercity', direction: 'down', stops: NDLS_BPL, startMin: 6 * 60 + 0, classes: ['CC', '1A'], speedFactor: 0.78 },
  { number: '12002', name: 'Bhopal Shatabdi', type: 'Intercity', direction: 'up', stops: BPL_NDLS, startMin: 15 * 60 + 0, classes: ['CC', '1A'], speedFactor: 0.78 },
  { number: '12049', name: 'Gatimaan Express', type: 'Vande Bharat', direction: 'up', stops: AGC_NDLS, startMin: 17 * 60 + 50, speedFactor: 0.68 },
  { number: '12050', name: 'Gatimaan Express', type: 'Vande Bharat', direction: 'down', stops: NDLS_AGC, startMin: 8 * 60 + 10, speedFactor: 0.68 },

  // Central / Cross-trunk feeders (raises density at NGP, JHS, CNB)
  { number: '12105', name: 'Vidarbha Link Exp', type: 'Express', direction: 'up', stops: NGP_JHS, startMin: 10 * 60 + 15, speedFactor: 0.98 },
  { number: '12106', name: 'Vidarbha Link Exp', type: 'Express', direction: 'down', stops: JHS_NGP, startMin: 11 * 60 + 40, speedFactor: 0.98 },
  { number: '11107', name: 'Bundelkhand Intercity', type: 'Express', direction: 'up', stops: JHS_CNB_LKO, startMin: 13 * 60 + 20, speedFactor: 1.0 },
  { number: '11108', name: 'Bundelkhand Intercity', type: 'Express', direction: 'down', stops: LKO_CNB_JHS, startMin: 14 * 60 + 10, speedFactor: 1.0 },
  { number: '15003', name: 'Kanpur Varanasi Exp', type: 'Express', direction: 'down', stops: CNB_BSB, startMin: 7 * 60 + 50, speedFactor: 1.04 },
  { number: '15004', name: 'Varanasi Kanpur Exp', type: 'Express', direction: 'up', stops: BSB_CNB, startMin: 16 * 60 + 30, speedFactor: 1.04 },
  { number: '12913', name: 'Nagpur Itarsi Link', type: 'Superfast', direction: 'up', stops: ['NGP', 'ET', 'BPL', 'JHS'], startMin: 16 * 60 + 45, speedFactor: 0.94 },
  { number: '12914', name: 'Jhansi Nagpur Link', type: 'Superfast', direction: 'down', stops: ['JHS', 'BPL', 'ET', 'NGP'], startMin: 17 * 60 + 15, speedFactor: 0.94 },
  { number: '12191', name: 'Shridham Central Exp', type: 'Superfast', direction: 'up', stops: ['NGP', 'ET', 'BPL', 'JHS', 'GWL', 'AGC', 'MTJ', 'NZM'], startMin: 19 * 60 + 10, speedFactor: 0.96 },
  { number: '12192', name: 'Shridham Central Exp', type: 'Superfast', direction: 'down', stops: ['NZM', 'MTJ', 'AGC', 'GWL', 'JHS', 'BPL', 'ET', 'NGP'], startMin: 14 * 60 + 25, speedFactor: 0.96 },

  // Slow passengers across hubs (stop everywhere)
  { number: '54301', name: 'Delhi–Agra Passenger', type: 'Passenger', direction: 'down', stops: ['DLI', 'NDLS', 'NZM', 'MTJ', 'AGC'], startMin: 9 * 60 + 15, speedFactor: 1.25 },
  { number: '54302', name: 'Agra–Delhi Passenger', type: 'Passenger', direction: 'up', stops: ['AGC', 'MTJ', 'NZM', 'NDLS', 'DLI'], startMin: 14 * 60 + 5, speedFactor: 1.25 },
  { number: '54305', name: 'Kanpur–Lucknow MEMU', type: 'Passenger', direction: 'down', stops: ['CNB', 'LKO'], startMin: 10 * 60 + 10, speedFactor: 1.2 },
  { number: '54306', name: 'Lucknow–Kanpur MEMU', type: 'Passenger', direction: 'up', stops: ['LKO', 'CNB'], startMin: 17 * 60 + 15, speedFactor: 1.2 },
  { number: '54309', name: 'Jhansi–Gwalior Passenger', type: 'Passenger', direction: 'up', stops: ['JHS', 'GWL', 'AGC'], startMin: 15 * 60 + 20, speedFactor: 1.25 },
  { number: '54310', name: 'Agra–Jhansi Passenger', type: 'Passenger', direction: 'down', stops: ['AGC', 'GWL', 'JHS'], startMin: 8 * 60 + 40, speedFactor: 1.25 },
  { number: '64101', name: 'BZA–GNT MEMU', type: 'Passenger', direction: 'down', stops: ['BZA', 'TEL', 'GNT'], startMin: 16 * 60 + 30, speedFactor: 1.2 },
  { number: '64102', name: 'GNT–BZA MEMU', type: 'Passenger', direction: 'up', stops: ['GNT', 'TEL', 'BZA'], startMin: 17 * 60 + 5, speedFactor: 1.2 },
  { number: '64105', name: 'NGP–BPQ Passenger', type: 'Passenger', direction: 'down', stops: ['NGP', 'BPQ'], startMin: 14 * 60 + 45, speedFactor: 1.25 },
  { number: '64106', name: 'BPQ–NGP Passenger', type: 'Passenger', direction: 'up', stops: ['BPQ', 'NGP'], startMin: 15 * 60 + 15, speedFactor: 1.25 },
  { number: '64109', name: 'BZA–OGL MEMU', type: 'Passenger', direction: 'down', stops: ['BZA', 'TEL', 'OGL'], startMin: 18 * 60 + 10, speedFactor: 1.2 },

  // Background freight movements
  { number: 'FR-101', name: 'BOXN Coal Freight (Up)', type: 'Freight', direction: 'up', stops: ['BPQ', 'NGP', 'ET', 'BPL', 'JHS'], startMin: 14 * 60 + 0, speedFactor: 1.35 },
  { number: 'FR-102', name: 'Container Freight (Down)', type: 'Freight', direction: 'down', stops: ['NDLS', 'CNB', 'PRYJ'], startMin: 15 * 60 + 30, speedFactor: 1.4 },
  { number: 'FR-103', name: 'Steel Rake Freight', type: 'Freight', direction: 'down', stops: ['VSKP', 'RJY', 'BZA', 'TEL'], startMin: 16 * 60 + 0, speedFactor: 1.35 },
  { number: 'FR-104', name: 'Grain Freight (Up)', type: 'Freight', direction: 'up', stops: ['ASR', 'LDH', 'UMB', 'NDLS'], startMin: 13 * 60 + 0, speedFactor: 1.38 },
];

export function generateExtraTrains(seed = DEFAULT_EXTRA_SEED) {
  const rng = createSeededRng(seed);
  return TRAIN_SPECS.map((spec) => buildTrain(spec, rng));
}

export const EXTRA_TRAINS = generateExtraTrains(DEFAULT_EXTRA_SEED);
