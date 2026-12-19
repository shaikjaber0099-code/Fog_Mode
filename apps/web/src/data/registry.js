// Registry merging existing Fog Mode data with additive extras.
// On ANY ID, code, or train-number collision, EXISTING wins and extra is skipped
// with a dev console.warn. Includes Dijkstra shortest-time routing and the
// RailDataSource service adapter with memoized selectors.

import { buildWalkingMatrix, EXTRA_EDGES, EXTRA_STATIONS, STATION_META_SUPPLEMENTS } from './network.extra.js';
import { buildStationPlatformSchedule, computeStopDelay } from './platforms.extra.js';
import { DEFAULT_EXTRA_SEED, EXTRA_TRAINS, generateExtraTrains } from './trains.extra.js';

function warnCollision(kind, key) {
  if (typeof console !== 'undefined' && typeof console.warn === 'function') {
    console.warn(`[fog-registry] Collision on ${kind} "${key}" — keeping EXISTING entry, skipping extra.`);
  }
}

function normalizeExistingStation(s) {
  const code = s.code;
  const sup = STATION_META_SUPPLEMENTS[code];
  const platforms = s.platforms ?? 6;
  return {
    ...s,
    lat: s.lat ?? s.coords?.lat ?? 17.4,
    lng: s.lng ?? s.coords?.lng ?? 78.5,
    city: s.city ?? s.name?.replace(/ Jn$/i, '') ?? code,
    state: s.state ?? '',
    platforms,
    platformList: Array.from({ length: platforms }, (_, i) => String(i + 1)),
    zone: s.zone ?? sup?.zone ?? (s.lat >= 25.5 || (s.coords?.lat ?? 0) >= 25.5 ? 'North' : (s.lat ?? s.coords?.lat ?? 0) >= 19.5 ? 'Central' : 'South'),
    facilities: s.facilities ?? sup?.facilities ?? ['Food', 'Water', 'Waiting Room', 'ATM', 'Cloak Room'],
    walkingMatrix: s.walkingMatrix ?? sup?.walkingMatrix ?? buildWalkingMatrix(platforms, code.charCodeAt(0)),
    fogSensitivity: s.fogSensitivity ?? sup?.fogSensitivity ?? ((s.lat ?? s.coords?.lat ?? 0) >= 25.5 ? 0.85 : (s.lat ?? s.coords?.lat ?? 0) >= 19.5 ? 0.35 : 0.14),
    source: 'existing',
  };
}

/**
 * Merges existing stations, edges, and trains with additive extras.
 * Existing entries ALWAYS win on collision (code or train number).
 */
export function mergeNetwork(existing = {}, extras = {}) {
  const existingStations = existing.stations ?? [];
  const existingTrains = existing.trains ?? [];
  const existingEdges = existing.edges ?? [];

  const extraStations = extras.stations ?? EXTRA_STATIONS;
  const extraTrains = extras.trains ?? EXTRA_TRAINS;
  const extraEdges = extras.edges ?? EXTRA_EDGES;

  const stationByCode = new Map();
  const mergedStations = [];
  const skippedCollisions = { stations: [], trains: [] };

  for (const s of existingStations) {
    if (stationByCode.has(s.code)) continue;
    const norm = normalizeExistingStation(s);
    stationByCode.set(norm.code, norm);
    mergedStations.push(norm);
  }

  for (const s of extraStations) {
    if (stationByCode.has(s.code)) {
      warnCollision('station', s.code);
      skippedCollisions.stations.push(s.code);
      continue;
    }
    stationByCode.set(s.code, s);
    mergedStations.push(s);
  }

  const trainByNumber = new Map();
  const mergedTrains = [];

  for (const t of existingTrains) {
    const num = String(t.number ?? t.trainNo);
    if (!num || trainByNumber.has(num)) continue;
    // Normalize existing ScheduledTrainOption minimally into catalog shape (without mutating original)
    const normalized = t.stops
      ? t
      : {
          number: num,
          name: t.name ?? t.trainName ?? `Train ${num}`,
          type: t.type ?? 'Express',
          direction: t.direction ?? 'down',
          fromCode: t.fromCode,
          toCode: t.toCode,
          daysOfRun: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          classes: ['2A', '3A', 'SL', '2S'],
          color: '#1F9D63',
          totalDistanceKm: 350,
          totalDurationMin: 340,
          source: 'existing',
          stops: (() => {
            const parseM = (hhmm) => {
              const [h, m] = String(hhmm ?? '12:00').split(':').map(Number);
              return (h || 0) * 60 + (m || 0);
            };
            const dep = parseM(t.departureIst);
            const arrRaw = parseM(t.arrivalIst);
            const arr = arrRaw < dep ? arrRaw + 1440 : arrRaw;
            return [
              {
                stationCode: t.fromCode,
                arrivalMin: dep,
                departureMin: dep,
                arrivalAbsMin: dep,
                departureAbsMin: dep,
                dayOffset: 0,
                haltMin: 0,
                distanceKm: 0,
                baseDelayMin: 4,
                isOrigin: true,
                isTerminating: false,
                platform: null,
              },
              {
                stationCode: t.toCode,
                arrivalMin: arr % 1440,
                departureMin: arr % 1440,
                arrivalAbsMin: arr,
                departureAbsMin: arr,
                dayOffset: Math.floor(arr / 1440),
                haltMin: 0,
                distanceKm: 350,
                baseDelayMin: 4,
                isOrigin: false,
                isTerminating: true,
                platform: null,
              },
            ];
          })(),
        };
    trainByNumber.set(num, normalized);
    mergedTrains.push(normalized);
  }

  for (const t of extraTrains) {
    const num = String(t.number ?? t.trainNo);
    if (trainByNumber.has(num)) {
      warnCollision('train', num);
      skippedCollisions.trains.push(num);
      continue;
    }
    trainByNumber.set(num, t);
    mergedTrains.push(t);
  }

  // Build undirected adjacency graph
  const edgeKeys = new Set();
  const mergedEdges = [];
  const adjacency = new Map();

  function addEdge(e) {
    const key = [e.from, e.to].sort().join('|');
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    mergedEdges.push(e);
    if (!adjacency.has(e.from)) adjacency.set(e.from, []);
    if (!adjacency.has(e.to)) adjacency.set(e.to, []);
    adjacency.get(e.from).push({ to: e.to, distanceKm: e.distanceKm, minutes: e.minutes });
    adjacency.get(e.to).push({ to: e.from, distanceKm: e.distanceKm, minutes: e.minutes });
  }

  for (const e of existingEdges) addEdge(e);
  for (const e of extraEdges) addEdge(e);

  return {
    stations: mergedStations,
    stationByCode,
    trains: mergedTrains,
    trainByNumber,
    edges: mergedEdges,
    adjacency,
    skippedCollisions,
  };
}

/**
 * Dijkstra shortest-time path on the merged undirected rail graph.
 */
export function findShortestRoute(registry, fromCode, toCode) {
  if (!fromCode || !toCode || fromCode === toCode) return null;
  const { adjacency } = registry;
  if (!adjacency.has(fromCode) || !adjacency.has(toCode)) return null;

  const dist = new Map();
  const km = new Map();
  const prev = new Map();
  const visited = new Set();

  for (const node of adjacency.keys()) dist.set(node, Infinity);
  dist.set(fromCode, 0);
  km.set(fromCode, 0);

  while (true) {
    let curr = null;
    let best = Infinity;
    for (const [node, d] of dist.entries()) {
      if (!visited.has(node) && d < best) {
        best = d;
        curr = node;
      }
    }
    if (!curr || curr === toCode) break;
    visited.add(curr);

    for (const edge of adjacency.get(curr) ?? []) {
      if (visited.has(edge.to)) continue;
      const alt = best + edge.minutes;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        km.set(edge.to, (km.get(curr) ?? 0) + edge.distanceKm);
        prev.set(edge.to, curr);
      }
    }
  }

  if (!Number.isFinite(dist.get(toCode))) return null;

  const path = [];
  let cur = toCode;
  while (cur) {
    path.unshift(cur);
    cur = prev.get(cur);
  }

  return {
    path,
    totalMinutes: dist.get(toCode),
    totalDistanceKm: km.get(toCode) ?? 0,
  };
}

/**
 * Finds direct and one-change routes between ANY two stations in the merged registry.
 */
export function findConnectingRoutes(registry, fromCode, toCode) {
  const pathInfo = findShortestRoute(registry, fromCode, toCode);
  const direct = [];
  const oneChange = [];

  const trainsFrom = new Map();
  const trainsTo = new Map();

  for (const train of registry.trains) {
    const fi = train.stops.findIndex((s) => s.stationCode === fromCode);
    const ti = train.stops.findIndex((s) => s.stationCode === toCode);

    if (fi >= 0 && ti > fi) {
      direct.push({
        train,
        fromStop: train.stops[fi],
        toStop: train.stops[ti],
        durationMin: train.stops[ti].arrivalAbsMin - train.stops[fi].departureAbsMin,
      });
    }
    if (fi >= 0) {
      for (let k = fi + 1; k < train.stops.length; k++) {
        const hub = train.stops[k].stationCode;
        if (!trainsFrom.has(hub)) trainsFrom.set(hub, []);
        trainsFrom.get(hub).push({ train, fromStop: train.stops[fi], hubStop: train.stops[k] });
      }
    }
    if (ti >= 0) {
      for (let k = 0; k < ti; k++) {
        const hub = train.stops[k].stationCode;
        if (!trainsTo.has(hub)) trainsTo.set(hub, []);
        trainsTo.get(hub).push({ train, hubStop: train.stops[k], toStop: train.stops[ti] });
      }
    }
  }

  // Pick strong interchange hubs preferring stations along the Dijkstra shortest path
  const pathSet = new Set(pathInfo?.path ?? []);
  const candidateHubs = [];
  for (const hub of trainsFrom.keys()) {
    if (hub === fromCode || hub === toCode) continue;
    if (!trainsTo.has(hub)) continue;
    const onPath = pathSet.has(hub) ? 0 : 1;
    const st = registry.stationByCode.get(hub);
    candidateHubs.push({ hub, onPath, platforms: -(st?.platforms ?? 0) });
  }
  candidateHubs.sort((a, b) => a.onPath - b.onPath || a.platforms - b.platforms);

  for (const { hub } of candidateHubs.slice(0, 6)) {
    const legAList = trainsFrom.get(hub) ?? [];
    const legBList = trainsTo.get(hub) ?? [];
    for (const a of legAList.slice(0, 4)) {
      for (const b of legBList.slice(0, 4)) {
        if (a.train.number === b.train.number) continue;
        // Circular wrap wait 15..480m
        let wait = b.hubStop.departureMin - a.hubStop.arrivalMin;
        if (wait < 0) wait += 1440;
        if (wait < 20 || wait > 480) continue;
        oneChange.push({
          interchangeCode: hub,
          trainA: a.train,
          trainB: b.train,
          legAFrom: a.fromStop,
          legAHub: a.hubStop,
          legBHub: b.hubStop,
          legBTo: b.toStop,
          waitMinutes: wait,
          totalMinutes:
            a.hubStop.arrivalAbsMin -
            a.fromStop.departureAbsMin +
            wait +
            (b.toStop.arrivalAbsMin - b.hubStop.departureAbsMin),
        });
      }
    }
  }

  oneChange.sort((a, b) => a.totalMinutes - b.totalMinutes);

  return {
    shortestPath: pathInfo,
    suggestedInterchange:
      oneChange[0]?.interchangeCode ??
      (pathInfo && pathInfo.path.length >= 3
        ? pathInfo.path[Math.floor(pathInfo.path.length / 2)]
        : candidateHubs[0]?.hub ?? null),
    direct: direct.sort((a, b) => a.durationMin - b.durationMin),
    oneChange: oneChange.slice(0, 12),
  };
}

/**
 * Creates a RailDataSource adapter backed by the merged SIMULATED registry.
 * Memoizes per-station platform schedules for instant re-renders.
 * A live API adapter can implement the same interface later without UI changes.
 */
export function createSimulatedRailDataSource(existingData, options = {}) {
  const seed = options.seed ?? DEFAULT_EXTRA_SEED;
  const registry = mergeNetwork(existingData, {
    stations: EXTRA_STATIONS,
    trains: seed === DEFAULT_EXTRA_SEED ? EXTRA_TRAINS : generateExtraTrains(seed),
    edges: EXTRA_EDGES,
  });

  const scheduleCache = new Map();
  const routesCache = new Map();

  function simCacheKey(code, simOpts = {}) {
    return `${code}|${Math.round((simOpts.nowMin ?? 1020) / 5)}|${simOpts.denseNorthernFog ? 1 : 0}|${simOpts.heavyFogExtraMin ?? 0}|${simOpts.forcedPlatformChange ? 1 : 0}|${simOpts.outerSignalHold ? 1 : 0}|${simOpts.cancelTrainB ? 1 : 0}|${simOpts.busyStationConflict ? 1 : 0}`;
  }

  return {
    mode: 'simulated',
    registry,

    getStations() {
      return registry.stations;
    },

    getStation(code) {
      return registry.stationByCode.get(code) ?? null;
    },

    getPlatformSchedule(code, simOpts = {}) {
      const station = registry.stationByCode.get(code);
      if (!station) return null;
      const key = simCacheKey(code, simOpts);
      if (scheduleCache.has(key)) return scheduleCache.get(key);
      const sched = buildStationPlatformSchedule(station, registry.trains, simOpts);
      scheduleCache.set(key, sched);
      return sched;
    },

    getTrainsAt(code, timeMin, simOpts = {}) {
      const sched = this.getPlatformSchedule(code, { ...simOpts, nowMin: timeMin });
      if (!sched) return [];
      return sched.allBlocks.filter(
        (b) => !b.cancelled && b.effArr <= timeMin && timeMin <= b.effDep,
      );
    },

    getArrivals(code, windowMin = 360, simOpts = {}) {
      const nowMin = simOpts.nowMin ?? 17 * 60;
      const sched = this.getPlatformSchedule(code, simOpts);
      if (!sched) return [];
      return sched.allBlocks
        .filter((b) => b.effArr >= nowMin - 30 && b.effArr <= nowMin + windowMin)
        .sort((a, b) => a.effArr - b.effArr);
    },

    getDepartures(code, windowMin = 360, simOpts = {}) {
      const nowMin = simOpts.nowMin ?? 17 * 60;
      const sched = this.getPlatformSchedule(code, simOpts);
      if (!sched) return [];
      return sched.allBlocks
        .filter((b) => !b.isTerminating && b.effDep >= nowMin - 20 && b.effDep <= nowMin + windowMin)
        .sort((a, b) => a.effDep - b.effDep);
    },

    getRoutes(fromCode, toCode) {
      const key = `${fromCode}|${toCode}`;
      if (routesCache.has(key)) return routesCache.get(key);
      const res = findConnectingRoutes(registry, fromCode, toCode);
      routesCache.set(key, res);
      return res;
    },

    getTrain(number) {
      return registry.trainByNumber.get(String(number)) ?? null;
    },

    getTrainPosition(number, timeMin, simOpts = {}) {
      const train = registry.trainByNumber.get(String(number));
      if (!train || train.stops.length === 0) return null;

      const stopsWithDelay = train.stops.map((st) => {
        const station = registry.stationByCode.get(st.stationCode);
        const { delayMin, cancelled, fogExtra } = computeStopDelay(train, st, station, simOpts);
        return {
          ...st,
          stationName: station?.name ?? st.stationCode,
          lat: station?.lat ?? 17.4,
          lng: station?.lng ?? 78.5,
          fogSensitivity: station?.fogSensitivity ?? 0.15,
          delayMin,
          fogExtra,
          cancelled,
          expectedArrMin: (st.arrivalAbsMin + delayMin) % 1440,
          expectedDepMin: (st.departureAbsMin + delayMin) % 1440,
          expectedArrAbs: st.arrivalAbsMin + delayMin,
          expectedDepAbs: st.departureAbsMin + delayMin,
        };
      });

      const first = stopsWithDelay[0];
      const last = stopsWithDelay[stopsWithDelay.length - 1];
      const tNorm = timeMin < first.arrivalAbsMin ? timeMin + 1440 : timeMin;
      const totalSpan = Math.max(1, last.expectedArrAbs - first.expectedDepAbs);
      const progress = Math.max(0, Math.min(1, (tNorm - first.expectedDepAbs) / totalSpan));

      // Interpolate lat/lng between enclosing stops
      let currStop = first;
      let nextStop = last;
      let lat = first.lat;
      let lng = first.lng;

      for (let i = 0; i < stopsWithDelay.length - 1; i++) {
        const a = stopsWithDelay[i];
        const b = stopsWithDelay[i + 1];
        if (tNorm >= a.expectedArrAbs && tNorm <= b.expectedArrAbs) {
          currStop = a;
          nextStop = b;
          const segSpan = Math.max(1, b.expectedArrAbs - a.expectedDepAbs);
          const segRatio = Math.max(0, Math.min(1, (tNorm - a.expectedDepAbs) / segSpan));
          lat = a.lat + (b.lat - a.lat) * segRatio;
          lng = a.lng + (b.lng - a.lng) * segRatio;
          break;
        }
      }
      if (tNorm >= last.expectedArrAbs) {
        currStop = last;
        nextStop = last;
        lat = last.lat;
        lng = last.lng;
      }

      return {
        train,
        stops: stopsWithDelay,
        progress,
        currentPos: [lat, lng],
        currentStop: currStop,
        nextStop,
        currentDelayMin: currStop.delayMin,
      };
    },
  };
}
