// SIMULATED multi-station rail network extension (South, Central, North India).
// Additive only: never modifies existing stations, edges, or hero demo data.
// Collision rule: existing entries ALWAYS win inside mergeNetwork().

const DEFAULT_FACILITIES = ['Food', 'Water', 'Waiting Room', 'ATM', 'Cloak Room'];

function buildPlatformList(count) {
  return Array.from({ length: count }, (_, i) => String(i + 1));
}

/**
 * Generates a realistic symmetric platform-to-platform walking-time matrix (minutes).
 * Examples: 1 -> 1 = 1 min, 1 -> 2 = 3..6 min, 1 -> 10 = 12..20 min.
 */
export function buildWalkingMatrix(count, seedOffset = 0) {
  const matrix = {};
  for (let i = 1; i <= count; i++) {
    const row = {};
    for (let j = 1; j <= count; j++) {
      if (i === j) {
        row[String(j)] = 1;
      } else {
        const span = Math.abs(i - j);
        // Smooth realistic FOB walk: adjacent 3-5m, wide span (9+) 12-20m
        const jitter = ((i * 7 + j * 13 + seedOffset) % 3); // 0..2
        const raw = Math.round(2.5 + span * 1.45 + jitter * 0.7);
        row[String(j)] = Math.max(3, Math.min(22, raw));
      }
    }
    matrix[String(i)] = row;
  }
  return matrix;
}

function makeStation(code, name, city, state, zone, lat, lng, platforms, fogSensitivity, facilities = DEFAULT_FACILITIES) {
  return {
    code,
    name,
    city,
    state,
    zone, // 'South' | 'Central' | 'North'
    lat,
    lng,
    platforms,
    platformList: buildPlatformList(platforms),
    facilities,
    walkingMatrix: buildWalkingMatrix(platforms, code.charCodeAt(0) + code.charCodeAt(code.length - 1)),
    fogSensitivity, // 0..1 (higher = thicker winter fog & larger delays)
    winterDelayMultiplier: Number((1 + fogSensitivity * 1.8).toFixed(2)),
    source: 'simulated',
  };
}

/**
 * Additional stations covering South, East, Central and North India.
 * Includes stations already present in legacy lists ONLY if mergeNetwork skips duplicates
 * (existing records win with a dev console.warn).
 */
export const EXTRA_STATIONS = [
  // South / East corridor
  makeStation('KCG', 'Kacheguda', 'Hyderabad', 'Telangana', 'South', 17.3905, 78.5008, 5, 0.14),
  makeStation('KZJ', 'Kazipet Jn', 'Warangal', 'Telangana', 'South', 17.9776, 79.5067, 4, 0.16),
  makeStation('WL', 'Warangal', 'Warangal', 'Telangana', 'South', 17.9689, 79.5941, 4, 0.15),
  makeStation('KMT', 'Khammam', 'Khammam', 'Telangana', 'South', 17.2473, 80.1514, 3, 0.15),
  makeStation('TEL', 'Tenali Jn', 'Tenali', 'Andhra Pradesh', 'South', 16.2428, 80.6400, 4, 0.16),
  makeStation('GNT', 'Guntur Jn', 'Guntur', 'Andhra Pradesh', 'South', 16.3067, 80.4365, 6, 0.16),
  makeStation('OGL', 'Ongole', 'Ongole', 'Andhra Pradesh', 'South', 15.5057, 80.0499, 3, 0.14),
  makeStation('NLR', 'Nellore', 'Nellore', 'Andhra Pradesh', 'South', 14.4426, 79.9865, 3, 0.12),
  makeStation('GDR', 'Gudur Jn', 'Gudur', 'Andhra Pradesh', 'South', 14.1494, 79.8505, 4, 0.12),
  makeStation('RU', 'Renigunta Jn', 'Tirupati', 'Andhra Pradesh', 'South', 13.6335, 79.5094, 4, 0.10),
  makeStation('TPTY', 'Tirupati', 'Tirupati', 'Andhra Pradesh', 'South', 13.6288, 79.4192, 4, 0.10),
  makeStation('MS', 'Chennai Egmore', 'Chennai', 'Tamil Nadu', 'South', 13.0785, 80.2612, 6, 0.08),
  makeStation('RJY', 'Rajahmundry', 'Rajahmundry', 'Andhra Pradesh', 'South', 16.9891, 81.7840, 4, 0.15),
  makeStation('VSKP', 'Visakhapatnam', 'Visakhapatnam', 'Andhra Pradesh', 'South', 17.7215, 83.2896, 8, 0.14),
  makeStation('SBC', 'KSR Bengaluru City', 'Bengaluru', 'Karnataka', 'South', 12.9781, 77.5696, 10, 0.18),

  // Central trunk
  makeStation('BPQ', 'Balharshah', 'Ballarpur', 'Maharashtra', 'Central', 19.8454, 79.3516, 5, 0.25),
  makeStation('NGP', 'Nagpur Jn', 'Nagpur', 'Maharashtra', 'Central', 21.1520, 79.0882, 8, 0.30),
  makeStation('ET', 'Itarsi Jn', 'Itarsi', 'Madhya Pradesh', 'Central', 22.6130, 77.7623, 7, 0.42),
  makeStation('BPL', 'Bhopal Jn', 'Bhopal', 'Madhya Pradesh', 'Central', 23.2689, 77.4126, 6, 0.50),
  makeStation('JHS', 'Jhansi Jn', 'Jhansi', 'Uttar Pradesh', 'Central', 25.4426, 78.5542, 7, 0.62),
  makeStation('GWL', 'Gwalior Jn', 'Gwalior', 'Madhya Pradesh', 'Central', 26.2183, 78.1828, 6, 0.72),

  // North corridor (HIGH fog sensitivity)
  makeStation('AGC', 'Agra Cantt', 'Agra', 'Uttar Pradesh', 'North', 27.1590, 77.9912, 6, 0.88),
  makeStation('MTJ', 'Mathura Jn', 'Mathura', 'Uttar Pradesh', 'North', 27.4748, 77.6737, 10, 0.84),
  makeStation('NZM', 'Hazrat Nizamuddin', 'Delhi', 'Delhi', 'North', 28.5877, 77.2507, 6, 0.90),
  makeStation('NDLS', 'New Delhi', 'Delhi', 'Delhi', 'North', 28.6429, 77.2191, 16, 0.92),
  makeStation('DLI', 'Old Delhi Jn', 'Delhi', 'Delhi', 'North', 28.6619, 77.2280, 16, 0.92),
  makeStation('ANVT', 'Anand Vihar Terminal', 'Delhi', 'Delhi', 'North', 28.6469, 77.3159, 7, 0.90),
  makeStation('CNB', 'Kanpur Central', 'Kanpur', 'Uttar Pradesh', 'North', 26.4539, 80.3510, 10, 0.90),
  makeStation('LKO', 'Lucknow Charbagh', 'Lucknow', 'Uttar Pradesh', 'North', 26.8318, 80.9191, 9, 0.89),
  makeStation('PRYJ', 'Prayagraj Jn', 'Prayagraj', 'Uttar Pradesh', 'North', 25.4469, 81.8295, 10, 0.78),
  makeStation('BSB', 'Varanasi Jn', 'Varanasi', 'Uttar Pradesh', 'North', 25.3268, 82.9862, 9, 0.80),
  makeStation('PNBE', 'Patna Jn', 'Patna', 'Bihar', 'North', 25.6030, 85.1376, 10, 0.76),
  makeStation('UMB', 'Ambala Cantt', 'Ambala', 'Haryana', 'North', 30.3398, 76.8397, 6, 0.91),
  makeStation('CDG', 'Chandigarh Jn', 'Chandigarh', 'Chandigarh', 'North', 30.7016, 76.8213, 4, 0.82),
  makeStation('LDH', 'Ludhiana Jn', 'Ludhiana', 'Punjab', 'North', 30.9120, 75.8477, 6, 0.90),
  makeStation('ASR', 'Amritsar Jn', 'Amritsar', 'Punjab', 'North', 31.6331, 74.8670, 6, 0.94),
  makeStation('JP', 'Jaipur Jn', 'Jaipur', 'Rajasthan', 'North', 26.9196, 75.7878, 6, 0.62),
];

/**
 * Supplement metadata for EXISTING stations (used ONLY for platform Gantt/facilities/fog
 * lookups — never replaces or mutates the existing station objects themselves).
 */
export const STATION_META_SUPPLEMENTS = {
  SC: { zone: 'South', fogSensitivity: 0.14, facilities: DEFAULT_FACILITIES, walkingMatrix: buildWalkingMatrix(10, 1) },
  HYB: { zone: 'South', fogSensitivity: 0.14, facilities: DEFAULT_FACILITIES, walkingMatrix: buildWalkingMatrix(6, 2) },
  BZA: { zone: 'South', fogSensitivity: 0.16, facilities: DEFAULT_FACILITIES, walkingMatrix: buildWalkingMatrix(10, 3) },
  MAS: { zone: 'South', fogSensitivity: 0.08, facilities: DEFAULT_FACILITIES, walkingMatrix: buildWalkingMatrix(12, 4) },
};

/**
 * Undirected rail graph edges (distanceKm, typical running minutes).
 * Merged additively with existing links without editing existing nodes or edges.
 */
export const EXTRA_EDGES = [
  // Hyderabad local & Warangal / Vijayawada corridor
  { from: 'SC', to: 'HYB', distanceKm: 10, minutes: 22 },
  { from: 'SC', to: 'KCG', distanceKm: 7, minutes: 18 },
  { from: 'SC', to: 'KZJ', distanceKm: 132, minutes: 135 },
  { from: 'KZJ', to: 'WL', distanceKm: 10, minutes: 18 },
  { from: 'WL', to: 'KMT', distanceKm: 107, minutes: 105 },
  { from: 'KMT', to: 'BZA', distanceKm: 98, minutes: 95 },
  { from: 'SC', to: 'GNT', distanceKm: 280, minutes: 295 },
  { from: 'GNT', to: 'TEL', distanceKm: 26, minutes: 30 },
  { from: 'TEL', to: 'BZA', distanceKm: 32, minutes: 35 },

  // Vijayawada -> East / South
  { from: 'BZA', to: 'RJY', distanceKm: 150, minutes: 145 },
  { from: 'RJY', to: 'VSKP', distanceKm: 201, minutes: 210 },
  { from: 'BZA', to: 'OGL', distanceKm: 138, minutes: 120 },
  { from: 'TEL', to: 'OGL', distanceKm: 106, minutes: 95 },
  { from: 'OGL', to: 'NLR', distanceKm: 117, minutes: 102 },
  { from: 'NLR', to: 'GDR', distanceKm: 39, minutes: 42 },
  { from: 'GDR', to: 'MAS', distanceKm: 137, minutes: 130 },
  { from: 'MAS', to: 'MS', distanceKm: 4, minutes: 14 },
  { from: 'GDR', to: 'RU', distanceKm: 83, minutes: 88 },
  { from: 'RU', to: 'TPTY', distanceKm: 10, minutes: 16 },
  { from: 'RU', to: 'MAS', distanceKm: 135, minutes: 145 },
  { from: 'RU', to: 'SBC', distanceKm: 255, minutes: 265 },
  { from: 'MAS', to: 'SBC', distanceKm: 358, minutes: 330 },
  { from: 'KCG', to: 'SBC', distanceKm: 560, minutes: 580 },

  // Hyderabad - Delhi Grand Trunk (SC/KZJ -> BPQ -> NGP -> ET -> BPL -> JHS -> GWL -> AGC -> MTJ -> NZM -> NDLS)
  { from: 'KZJ', to: 'BPQ', distanceKm: 234, minutes: 215 },
  { from: 'BPQ', to: 'NGP', distanceKm: 211, minutes: 195 },
  { from: 'NGP', to: 'ET', distanceKm: 298, minutes: 270 },
  { from: 'ET', to: 'BPL', distanceKm: 92, minutes: 95 },
  { from: 'BPL', to: 'JHS', distanceKm: 291, minutes: 245 },
  { from: 'JHS', to: 'GWL', distanceKm: 98, minutes: 82 },
  { from: 'GWL', to: 'AGC', distanceKm: 118, minutes: 102 },
  { from: 'AGC', to: 'MTJ', distanceKm: 54, minutes: 46 },
  { from: 'MTJ', to: 'NZM', distanceKm: 134, minutes: 118 },
  { from: 'NZM', to: 'NDLS', distanceKm: 7, minutes: 15 },
  { from: 'NDLS', to: 'DLI', distanceKm: 4, minutes: 12 },
  { from: 'NDLS', to: 'ANVT', distanceKm: 12, minutes: 24 },
  { from: 'NZM', to: 'ANVT', distanceKm: 10, minutes: 20 },

  // East-West & Northern trunk links
  { from: 'NDLS', to: 'CNB', distanceKm: 440, minutes: 315 },
  { from: 'ANVT', to: 'CNB', distanceKm: 430, minutes: 325 },
  { from: 'CNB', to: 'LKO', distanceKm: 74, minutes: 82 },
  { from: 'CNB', to: 'PRYJ', distanceKm: 194, minutes: 155 },
  { from: 'CNB', to: 'JHS', distanceKm: 220, minutes: 190 },
  { from: 'PRYJ', to: 'BSB', distanceKm: 125, minutes: 128 },
  { from: 'LKO', to: 'BSB', distanceKm: 286, minutes: 275 },
  { from: 'BSB', to: 'PNBE', distanceKm: 229, minutes: 220 },
  { from: 'PRYJ', to: 'PNBE', distanceKm: 344, minutes: 310 },
  { from: 'ET', to: 'PRYJ', distanceKm: 495, minutes: 440 },

  // Delhi -> Punjab / Chandigarh / Jaipur
  { from: 'NDLS', to: 'UMB', distanceKm: 198, minutes: 155 },
  { from: 'DLI', to: 'UMB', distanceKm: 195, minutes: 165 },
  { from: 'UMB', to: 'CDG', distanceKm: 45, minutes: 44 },
  { from: 'UMB', to: 'LDH', distanceKm: 114, minutes: 96 },
  { from: 'LDH', to: 'ASR', distanceKm: 136, minutes: 122 },
  { from: 'NDLS', to: 'JP', distanceKm: 303, minutes: 265 },
  { from: 'MTJ', to: 'JP', distanceKm: 222, minutes: 210 },
  { from: 'AGC', to: 'JP', distanceKm: 240, minutes: 225 },
];
