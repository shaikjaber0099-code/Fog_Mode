// SIMULATED platform scheduling, occupancy, delay propagation & conflict detection.
// Preserves existing hero train platforms (12728 PF 1, 12622 PF 4 at BZA).

import { formatNetworkEventAlert } from './networkEvents.extra.js';

export const PLATFORM_BUFFER_MIN = 3;
export const PLATFORM_ANNOUNCE_WINDOW_MIN = 20;

const HERO_FIXED_PLATFORMS = {
  BZA: {
    12728: '1',
    12622: '4',
  },
};

function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Computes effective simulated delay for a train at a given stop, applying
 * northern fog slowdown, heavy fog slider, and outer-signal hold controls.
 */
export function computeStopDelay(train, stop, station, simOpts = {}) {
  const {
    denseNorthernFog = false,
    heavyFogExtraMin = 0,
    outerSignalHold = false,
    cancelTrainB = false,
    heroTrainBNo = null,
  } = simOpts;

  if (cancelTrainB && heroTrainBNo && train.number === heroTrainBNo) {
    return { delayMin: 0, cancelled: true, fogExtra: 0 };
  }

  let delay = stop.baseDelayMin ?? 0;
  let fogExtra = 0;

  const fogSens = station?.fogSensitivity ?? 0.15;
  if (denseNorthernFog && fogSens >= 0.6) {
    fogExtra += Math.round(fogSens * 42);
  }
  if (heavyFogExtraMin > 0) {
    fogExtra += Math.round(heavyFogExtraMin * (0.4 + fogSens));
  }
  delay += fogExtra;

  if (outerSignalHold && train.type !== 'Vande Bharat') {
    delay += 11;
  }

  return { delayMin: Math.min(180, delay), cancelled: false, fogExtra };
}

/**
 * Builds preferred platform order:
 * - terminating/originating -> end platforms (1, last, 2, last-1...)
 * - through trains -> middle platforms outward
 */
function preferredPlatforms(platformCount, isEndService) {
  const list = Array.from({ length: platformCount }, (_, i) => i + 1);
  if (isEndService) {
    const out = [];
    let l = 0;
    let r = list.length - 1;
    while (l <= r) {
      out.push(String(list[l++]));
      if (l <= r) out.push(String(list[r--]));
    }
    return out;
  }
  const mid = Math.floor((list.length - 1) / 2);
  return list
    .slice()
    .sort((a, b) => Math.abs(a - 1 - mid) - Math.abs(b - 1 - mid))
    .map(String);
}

/**
 * Computes walking time (minutes) between two platforms at a station.
 */
export function getPlatformWalkMinutes(station, fromPf, toPf) {
  if (!fromPf || !toPf) return null;
  if (String(fromPf) === String(toPf)) return 1;
  const mat = station?.walkingMatrix;
  const val = mat?.[String(fromPf)]?.[String(toPf)];
  if (typeof val === 'number') return val;
  const span = Math.abs(Number(fromPf) - Number(toPf));
  if (!Number.isFinite(span)) return 8;
  return Math.max(3, Math.min(20, Math.round(2.5 + span * 1.45)));
}

/**
 * Returns platform disclosure state using the 20-minute announcement rule:
 * "unknown" until 20 min before arrival, then "announced" (uncertainty: 0).
 * Keeps existing uncertainty logic untouched; callers compose with it.
 */
export function getPlatformDisclosure(assignedPlatform, arrivalMinOfDay, nowMinOfDay) {
  const minsUntil = arrivalMinOfDay - nowMinOfDay;
  if (minsUntil > PLATFORM_ANNOUNCE_WINDOW_MIN) {
    return {
      status: 'unknown',
      platform: null,
      assignedPlatform,
      minutesUntilAnnouncement: Math.round(minsUntil - PLATFORM_ANNOUNCE_WINDOW_MIN),
      uncertaintyMinutes: 8, // complements existing platform-unknown uncertainty
    };
  }
  return {
    status: 'announced',
    platform: assignedPlatform,
    assignedPlatform,
    minutesUntilAnnouncement: 0,
    uncertaintyMinutes: 0,
  };
}

/**
 * Builds the full 24-hour per-platform time-slot schedule for one station,
 * including occupancy blocks, delay stretching, conflicts, outer holds, and alerts.
 */
export function buildStationPlatformSchedule(station, trains, simOpts = {}) {
  const platformCount = station.platforms ?? 6;
  const platformIds = Array.from({ length: platformCount }, (_, i) => String(i + 1));
  const nowMin = simOpts.nowMin ?? 17 * 60;
  const forcedPlatformChange = Boolean(simOpts.forcedPlatformChange);
  const busyStationConflict = Boolean(simOpts.busyStationConflict);
  const denseNorthernFog = Boolean(simOpts.denseNorthernFog);

  const slotsByPlatform = Object.fromEntries(platformIds.map((id) => [id, []]));
  const allBlocks = [];
  const events = [];
  const conflicts = [];

  // Collect every movement at this station across the day (wrap 0..1440)
  const rawMoves = [];
  for (const train of trains) {
    for (const stop of train.stops) {
      if (stop.stationCode !== station.code) continue;
      rawMoves.push({ train, stop });
    }
  }

  // Sort by scheduled arrival so earlier trains claim platforms first
  rawMoves.sort((a, b) => a.stop.arrivalMin - b.stop.arrivalMin);

  const heroFixed = HERO_FIXED_PLATFORMS[station.code] ?? {};
  const rememberTrainPf = new Map();

  for (const { train, stop } of rawMoves) {
    const { delayMin, cancelled, fogExtra } = computeStopDelay(train, stop, station, simOpts);

    if (cancelled) {
      const evt = formatNetworkEventAlert(
        'cancelled',
        { trainNo: train.number, trainName: train.name, stationCode: station.code },
        nowMin,
      );
      if (evt) events.push(evt);
    }

    const schedArr = stop.arrivalMin;
    const schedDep = stop.isTerminating ? schedArr + 18 : stop.departureMin < schedArr ? stop.departureMin + 1440 : stop.departureMin;
    const effArr = schedArr + delayMin;
    const effDep = schedDep + delayMin;
    const blockEnd = effDep + PLATFORM_BUFFER_MIN;

    const isEnd = stop.isOrigin || stop.isTerminating;
    const fixed = heroFixed[train.number];
    let desiredOrder = preferredPlatforms(platformCount, isEnd);
    if (fixed) {
      desiredOrder = [fixed, ...desiredOrder.filter((p) => p !== fixed)];
    } else if (rememberTrainPf.has(train.number)) {
      const prev = rememberTrainPf.get(train.number);
      desiredOrder = [prev, ...desiredOrder.filter((p) => p !== prev)];
    }

    const initialPf = desiredOrder[0] ?? '1';
    let assignedPf = initialPf;
    let platformChanged = false;
    let outerHoldMin = 0;
    let conflict = false;
    let blockingTrainNo = null;

    // Check if desired platform is occupied by an earlier/delayed train
    const firstSlotList = slotsByPlatform[initialPf] ?? [];
    const blocker = firstSlotList.find((s) => !s.cancelled && overlaps(effArr, blockEnd, s.effArr, s.blockEnd));

    if (blocker) {
      blockingTrainNo = blocker.trainNo;
      if (busyStationConflict && !fixed) {
        // Intentionally surface red conflict for Busy station demo control
        conflict = true;
        outerHoldMin = Math.max(4, Math.round(blocker.blockEnd - effArr));
      } else {
        // Try next free platform first
        const freeAlt = desiredOrder.find((pf) => {
          const list = slotsByPlatform[pf] ?? [];
          return !list.some((s) => !s.cancelled && overlaps(effArr, blockEnd, s.effArr, s.blockEnd));
        });
        if (freeAlt && freeAlt !== initialPf) {
          assignedPf = freeAlt;
          platformChanged = true;
          const walkMin = getPlatformWalkMinutes(station, initialPf, assignedPf) ?? 6;
          const evt = formatNetworkEventAlert(
            'platform_change',
            {
              trainNo: train.number,
              stationCode: station.code,
              fromPf: initialPf,
              toPf: assignedPf,
              walkMin,
            },
            nowMin,
          );
          if (evt) events.push(evt);
        } else {
          // No free platform: outer signal hold
          outerHoldMin = Math.max(4, Math.round(blocker.blockEnd - effArr));
          conflict = true;
          const evt = formatNetworkEventAlert(
            'outer_hold',
            {
              trainNo: train.number,
              stationCode: station.code,
              holdMinutes: outerHoldMin,
              blockingTrainNo,
            },
            nowMin,
          );
          if (evt) events.push(evt);
        }
      }
    }

    // Forced platform change demo toggle shifts one upcoming non-hero train
    if (
      forcedPlatformChange &&
      !fixed &&
      !platformChanged &&
      Math.abs(effArr - nowMin) <= 60 &&
      platformCount >= 4
    ) {
      const nextPf = String(((Number(assignedPf) + 3 - 1) % platformCount) + 1);
      const walkMin = getPlatformWalkMinutes(station, assignedPf, nextPf) ?? 8;
      const evt = formatNetworkEventAlert(
        'platform_change',
        {
          trainNo: train.number,
          stationCode: station.code,
          fromPf: assignedPf,
          toPf: nextPf,
          walkMin,
        },
        nowMin,
      );
      if (evt) events.push(evt);
      assignedPf = nextPf;
      platformChanged = true;
    }

    if (!fixed) rememberTrainPf.set(train.number, assignedPf);

    if (fogExtra >= 15 && denseNorthernFog) {
      const existingFogEvt = events.some((e) => e.type === 'fog_slowdown' && e.stationCode === station.code);
      if (!existingFogEvt) {
        const evt = formatNetworkEventAlert(
          'fog_slowdown',
          { stationCode: station.code, zone: station.zone ?? 'North', extraMinutes: fogExtra },
          nowMin,
        );
        if (evt) events.push(evt);
      }
    }

    const disclosure = getPlatformDisclosure(assignedPf, effArr, nowMin);

    const block = {
      id: `${station.code}-${train.number}-${stop.arrivalAbsMin}`,
      stationCode: station.code,
      trainNo: train.number,
      trainName: train.name,
      trainType: train.type,
      color: train.color ?? '#0F766E',
      direction: train.direction,
      classes: train.classes ?? [],
      fromCode: train.fromCode,
      toCode: train.toCode,
      platform: assignedPf,
      initialPlatform: initialPf,
      platformChanged,
      disclosure,
      schedArr,
      schedDep,
      effArr: effArr + outerHoldMin,
      effDep: effDep + outerHoldMin,
      blockEnd: effDep + outerHoldMin + PLATFORM_BUFFER_MIN,
      delayMin: delayMin + outerHoldMin,
      outerHoldMin,
      conflict,
      blockingTrainNo,
      cancelled,
      isHeroFixed: Boolean(fixed),
      isOrigin: stop.isOrigin,
      isTerminating: stop.isTerminating,
      source: train.source ?? 'simulated',
    };

    if (!slotsByPlatform[assignedPf]) slotsByPlatform[assignedPf] = [];
    slotsByPlatform[assignedPf].push(block);
    allBlocks.push(block);
    if (conflict) conflicts.push(block);
  }

  return {
    stationCode: station.code,
    platformIds,
    slotsByPlatform,
    allBlocks,
    conflicts,
    events,
  };
}
