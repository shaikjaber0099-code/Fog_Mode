import { RISK_CONFIG } from './config.js';
import { SEED_TRAINS } from './seed.js';
import { diffMinutes, getIstDateString, istTimeToUtc, parseUtcMs } from './time.js';
import type {
  AlternativeTrain,
  FeasibilityLabel,
  Journey,
  RiskEvaluation,
  ScheduledTrainOption,
} from './types.js';

export interface AlternativesInput {
  journey: Journey;
  evaluation: RiskEvaluation;
  timetable?: ScheduledTrainOption[];
  freshnessMinutes?: number;
}

function feasibilityRank(label: FeasibilityLabel): number {
  switch (label) {
    case 'Comfortable':
      return 0;
    case 'Tight':
      return 1;
    case 'Unlikely':
      return 2;
  }
}

/**
 * Pure alternatives engine per PRD Section 9:
 * - Candidates from interchange to destination departing within the next 8 hours
 *   after the conservative arrival + max transfer (also includes near-miss options
 *   labelled "Unlikely" so passengers can see why early trains were skipped).
 * - Ranks feasible first, then earliest destination arrival, then fewer risks.
 * - Always labels "Availability not verified" and SIMULATED when using seed timetable.
 */
export function rankAlternatives(input: AlternativesInput): AlternativeTrain[] {
  const { journey, evaluation, timetable = SEED_TRAINS, freshnessMinutes = 1 } = input;
  const fromCode = journey.interchangeCode;
  const toCode = journey.trainB.toCode;

  const anchorIso = evaluation.conservativeArrivalUtc ?? evaluation.estimatedArrivalUtc ?? journey.trainA.scheduledArrivalUtc;
  const anchorMs = parseUtcMs(anchorIso) ?? Date.now();
  const baseDate = getIstDateString(anchorIso);
  const windowEndMs = anchorMs + RISK_CONFIG.alternativesWindowHours * 60 * 60_000;

  const maxTransfer = evaluation.transfer.maxMinutes;
  const minTransfer = evaluation.transfer.minMinutes;
  const estArrIso = evaluation.estimatedArrivalUtc ?? journey.trainA.scheduledArrivalUtc;

  const candidates = timetable.filter(
    (t) => t.fromCode === fromCode && t.toCode === toCode && t.trainNo !== journey.trainB.trainNo,
  );

  const results: AlternativeTrain[] = [];

  for (const train of candidates) {
    // Check today and next day to handle midnight crossing cleanly
    for (const dayShift of [0, 1]) {
      const depUtc = istTimeToUtc(baseDate, train.departureIst, dayShift);
      const depMs = parseUtcMs(depUtc)!;
      if (depMs < anchorMs - 20 * 60_000 || depMs > windowEndMs) continue;

      const arrUtc = istTimeToUtc(baseDate, train.arrivalIst, dayShift + (train.dayOffset ?? 0));
      const waitMinutes = Math.max(0, Math.round(diffMinutes(depUtc, estArrIso)));
      const durationMinutes = Math.max(0, Math.round(diffMinutes(arrUtc, depUtc)));

      const conservativeBuffer = Math.round(diffMinutes(depUtc, anchorIso) - maxTransfer);
      const bestBaseIso = evaluation.bestArrivalUtc ?? estArrIso;
      const bestBuffer = Math.round(diffMinutes(depUtc, bestBaseIso) - minTransfer);

      let feasibility: FeasibilityLabel = 'Unlikely';
      let riskNote = 'Departs too close to conservative arrival.';
      if (conservativeBuffer >= 15) {
        feasibility = 'Comfortable';
        riskNote =
          train.typicalReliability === 'high'
            ? 'Healthy transfer cushion and historically steady corridor.'
            : 'Good cushion; monitor platform announcement closer to arrival.';
      } else if (conservativeBuffer >= 0 || bestBuffer >= 10) {
        feasibility = 'Tight';
        riskNote = 'Doable if Train A avoids further delay and platform is announced early.';
      }

      results.push({
        trainNo: train.trainNo,
        trainName: train.trainName,
        fromCode,
        toCode,
        departureUtc: depUtc,
        arrivalUtc: arrUtc,
        waitMinutes,
        durationMinutes,
        bufferMinutes: conservativeBuffer,
        transferRangeMinutes: [Math.round(minTransfer), Math.round(maxTransfer)],
        feasibility,
        dataSource: 'SIMULATED timetable',
        freshnessMinutes,
        simulated: true,
        verificationLabel: 'Availability not verified',
        riskNote,
      });
    }
  }

  // Deduplicate by trainNo + departureUtc
  const seen = new Set<string>();
  const unique = results.filter((r) => {
    const key = `${r.trainNo}|${r.departureUtc}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  unique.sort((a, b) => {
    const fDiff = feasibilityRank(a.feasibility) - feasibilityRank(b.feasibility);
    if (fDiff !== 0) return fDiff;
    const arrDiff = (parseUtcMs(a.arrivalUtc) ?? 0) - (parseUtcMs(b.arrivalUtc) ?? 0);
    if (arrDiff !== 0) return arrDiff;
    return b.bufferMinutes - a.bufferMinutes;
  });

  return unique.slice(0, 6);
}
