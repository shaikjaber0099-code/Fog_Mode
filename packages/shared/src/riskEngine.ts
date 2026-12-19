import { RISK_CONFIG } from './config.js';
import { addMinutesUtc, diffMinutes, formatIstTime, parseUtcMs } from './time.js';
import type {
  ConfidenceBreakdown,
  HysteresisState,
  Journey,
  NormalizedTrainUpdate,
  RiskEvaluation,
  RiskStatus,
  Station,
  TransferRange,
} from './types.js';

export interface RiskEngineInput {
  journey: Journey;
  station: Station;
  update: NormalizedTrainUpdate;
  nowUtc: string;
  previousDelayHistory?: number[]; // oldest -> newest prior delays before this update
  hysteresisState?: HysteresisState | null;
  evaluationId?: string;
}

export interface RiskEngineOutput {
  evaluation: RiskEvaluation;
  nextHysteresisState: HysteresisState;
  transitionOccurred: boolean;
  fromStatus: RiskStatus;
  toStatus: RiskStatus;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function severityRank(status: RiskStatus): number {
  switch (status) {
    case 'SAFE':
      return 0;
    case 'AT_RISK':
      return 1;
    case 'CRITICAL':
      return 2;
    case 'INSUFFICIENT_DATA':
      return 3;
  }
}

/**
 * Computes whether the delay increased in the last two updates.
 * PRD Section 8.2: trend penalty = 3 if delay increased in last two updates.
 */
export function computeDelayTrend(
  previousDelays: number[],
  currentDelay: number | null,
): { trend: 'rising' | 'falling' | 'steady' | 'unknown'; trendPenalty: number } {
  if (currentDelay === null) return { trend: 'unknown', trendPenalty: 0 };
  if (previousDelays.length === 0) return { trend: 'steady', trendPenalty: 0 };

  const last = previousDelays[previousDelays.length - 1];
  const delta1 = currentDelay - last;

  if (previousDelays.length >= 2) {
    const prev = previousDelays[previousDelays.length - 2];
    const delta0 = last - prev;
    if (delta0 > 0 && delta1 > 0) {
      return { trend: 'rising', trendPenalty: RISK_CONFIG.sigmaTrendPenaltyMinutes };
    }
    if (delta0 < 0 && delta1 < 0) {
      return { trend: 'falling', trendPenalty: 0 };
    }
  }

  if (delta1 >= 2) {
    return { trend: 'rising', trendPenalty: RISK_CONFIG.sigmaTrendPenaltyMinutes };
  }
  if (delta1 <= -2) {
    return { trend: 'falling', trendPenalty: 0 };
  }
  return { trend: 'steady', trendPenalty: 0 };
}

/**
 * Computes transfer time range per PRD Section 8.2.3:
 * - Platform known: [base, base + platformKnownExtra (2)]
 * - Platform unknown: [base, base + platformUnknownExtra]
 * Multiplied by pace factor, then + step-free extra when needed.
 */
export function computeTransferRange(
  station: Station,
  platformKnown: boolean,
  pace: Journey['preferences']['pace'],
  needsStepFree: boolean,
  extraPlatformJumpMinutes = 0,
): TransferRange {
  const cfg = station.transfer;
  const paceFactor = RISK_CONFIG.paceFactors[pace];
  const baseMin = cfg.baseWalkMinutes + extraPlatformJumpMinutes;
  const baseMax =
    baseMin +
    (platformKnown
      ? cfg.platformKnownExtraMinutes ?? RISK_CONFIG.defaultPlatformKnownExtraMinutes
      : cfg.platformUnknownExtraMinutes ?? RISK_CONFIG.defaultPlatformUnknownExtraMinutes);

  const stepFreeExtra = needsStepFree
    ? cfg.stepFreeExtraMinutes ?? RISK_CONFIG.defaultStepFreeExtraMinutes
    : 0;

  const minMinutes = round1(baseMin * paceFactor + stepFreeExtra);
  const maxMinutes = round1(baseMax * paceFactor + stepFreeExtra);
  const midpointMinutes = round1((minMinutes + maxMinutes) / 2);

  return {
    minMinutes,
    maxMinutes,
    midpointMinutes,
    platformKnown,
    paceFactor,
    stepFreeExtra,
    label: cfg.label,
  };
}

/**
 * Computes confidence score (0..100) per PRD Section 8.2.5:
 * 100 - staleness (up to 40) - platform unknown (15) - provider unreliability (up to 20) - missing fields (up to 20).
 */
export function computeConfidence(params: {
  updateAgeMinutes: number | null;
  platformKnown: boolean;
  providerReliability: number;
  missingFields: string[];
  hasEstimatedArrival: boolean;
}): ConfidenceBreakdown {
  let stalenessPenalty = 0;
  if (params.updateAgeMinutes === null) {
    stalenessPenalty = RISK_CONFIG.confidenceStalenessMaxPenalty;
  } else if (params.updateAgeMinutes > RISK_CONFIG.confidenceStalenessGraceMinutes) {
    stalenessPenalty = clamp(
      Math.round(
        (params.updateAgeMinutes - RISK_CONFIG.confidenceStalenessGraceMinutes) *
          RISK_CONFIG.confidenceStalenessPerMinute,
      ),
      0,
      RISK_CONFIG.confidenceStalenessMaxPenalty,
    );
  }

  const platformUnknownPenalty = params.platformKnown
    ? 0
    : RISK_CONFIG.confidencePlatformUnknownPenalty;

  const providerUnreliabilityPenalty = clamp(
    Math.round(
      (1 - clamp(params.providerReliability, 0, 1)) *
        RISK_CONFIG.confidenceProviderUnreliabilityMaxPenalty,
    ),
    0,
    RISK_CONFIG.confidenceProviderUnreliabilityMaxPenalty,
  );

  // Exclude 'platform' from double counting since platformUnknownPenalty already accounts for it
  const otherMissing = params.missingFields.filter((f) => f !== 'platform');
  let missingFieldsPenalty = 0;
  if (!params.hasEstimatedArrival) {
    missingFieldsPenalty = RISK_CONFIG.confidenceMissingFieldsMaxPenalty;
  } else if (otherMissing.length > 0) {
    missingFieldsPenalty = clamp(
      otherMissing.length * 10,
      0,
      RISK_CONFIG.confidenceMissingFieldsMaxPenalty,
    );
  }

  const total = clamp(
    RISK_CONFIG.confidenceBase -
      stalenessPenalty -
      platformUnknownPenalty -
      providerUnreliabilityPenalty -
      missingFieldsPenalty,
    0,
    100,
  );

  return {
    total,
    stalenessPenalty,
    platformUnknownPenalty,
    providerUnreliabilityPenalty,
    missingFieldsPenalty,
  };
}

/**
 * Pure risk status rule evaluator (PRD Section 8.3).
 * Never returns SAFE when data is missing or stale.
 */
export function evaluateRawStatus(params: {
  hasUsableEstimatedArrival: boolean;
  updateAgeMinutes: number | null;
  minutesUntilTrainAArrival: number | null;
  confidence: number;
  bestBufferMinutes: number | null;
  conservativeBufferMinutes: number | null;
  safetyMarginMinutes: number;
}): RiskStatus {
  const isStaleNearArrival =
    params.updateAgeMinutes !== null &&
    params.updateAgeMinutes > RISK_CONFIG.insufficientStaleAgeMinutes &&
    (params.minutesUntilTrainAArrival === null ||
      params.minutesUntilTrainAArrival <= RISK_CONFIG.insufficientNearArrivalWindowMinutes);

  if (
    !params.hasUsableEstimatedArrival ||
    isStaleNearArrival ||
    params.confidence < RISK_CONFIG.insufficientConfidenceThreshold
  ) {
    return 'INSUFFICIENT_DATA';
  }

  if (params.bestBufferMinutes !== null && params.bestBufferMinutes < 0) {
    return 'CRITICAL';
  }

  if (
    params.conservativeBufferMinutes !== null &&
    params.conservativeBufferMinutes >= params.safetyMarginMinutes &&
    params.confidence >= RISK_CONFIG.safeConfidenceThreshold
  ) {
    return 'SAFE';
  }

  return 'AT_RISK';
}

/**
 * Hysteresis engine (PRD Section 8.4):
 * - Worse status: immediate for CRITICAL & INSUFFICIENT_DATA; 1 confirming eval for AT_RISK.
 * - Better status: 2 consecutive evaluations exceeding threshold + 3-minute dead band.
 */
export function applyHysteresis(params: {
  rawStatus: RiskStatus;
  previous: HysteresisState | null | undefined;
  bestBufferMinutes: number | null;
  conservativeBufferMinutes: number | null;
  safetyMarginMinutes: number;
  confidence: number;
  nowUtc: string;
}): { status: RiskStatus; nextState: HysteresisState; note: string | null } {
  const { rawStatus, previous, bestBufferMinutes, conservativeBufferMinutes, safetyMarginMinutes, confidence, nowUtc } = params;

  if (!previous) {
    return {
      status: rawStatus,
      nextState: {
        currentStatus: rawStatus,
        pendingStatus: null,
        pendingCount: 0,
        lastUpdatedAtUtc: nowUtc,
      },
      note: null,
    };
  }

  const current = previous.currentStatus;
  const deadBand = RISK_CONFIG.hysteresisDeadBandMinutes;

  // Same status clears any pending transition
  if (rawStatus === current) {
    return {
      status: current,
      nextState: {
        currentStatus: current,
        pendingStatus: null,
        pendingCount: 0,
        lastUpdatedAtUtc: nowUtc,
      },
      note: null,
    };
  }

  // Never hide CRITICAL or INSUFFICIENT_DATA behind hysteresis
  if (rawStatus === 'INSUFFICIENT_DATA' || rawStatus === 'CRITICAL') {
    return {
      status: rawStatus,
      nextState: {
        currentStatus: rawStatus,
        pendingStatus: null,
        pendingCount: 0,
        lastUpdatedAtUtc: nowUtc,
      },
      note: `Immediate transition to ${rawStatus} for passenger safety.`,
    };
  }

  // Moving from INSUFFICIENT_DATA back to a live status requires 2 fresh evals
  // (plus dead band if targeting SAFE).
  if (current === 'INSUFFICIENT_DATA') {
    const meetsRecovery =
      rawStatus === 'SAFE'
        ? conservativeBufferMinutes !== null &&
          conservativeBufferMinutes >= safetyMarginMinutes + deadBand &&
          confidence >= RISK_CONFIG.safeConfidenceThreshold
        : true;

    if (!meetsRecovery) {
      return {
        status: current,
        nextState: {
          currentStatus: current,
          pendingStatus: null,
          pendingCount: 0,
          lastUpdatedAtUtc: nowUtc,
        },
        note: `Waiting for fresh buffer ≥ +${safetyMarginMinutes + deadBand}m before declaring SAFE.`,
      };
    }

    const count = previous.pendingStatus === rawStatus ? previous.pendingCount + 1 : 1;
    if (count >= RISK_CONFIG.recoveryConfirmEvaluations) {
      return {
        status: rawStatus,
        nextState: {
          currentStatus: rawStatus,
          pendingStatus: null,
          pendingCount: 0,
          lastUpdatedAtUtc: nowUtc,
        },
        note: `Feed recovered across ${count} consecutive checks.`,
      };
    }
    return {
      status: current,
      nextState: {
        currentStatus: current,
        pendingStatus: rawStatus,
        pendingCount: count,
        lastUpdatedAtUtc: nowUtc,
      },
      note: `Confirming recovery (${count}/${RISK_CONFIG.recoveryConfirmEvaluations}).`,
    };
  }

  const movingWorse = severityRank(rawStatus) > severityRank(current);

  if (movingWorse) {
    // Only SAFE -> AT_RISK reaches here (CRITICAL already returned immediately)
    const count = previous.pendingStatus === rawStatus ? previous.pendingCount + 1 : 1;
    if (count >= RISK_CONFIG.atRiskConfirmEvaluations) {
      return {
        status: rawStatus,
        nextState: {
          currentStatus: rawStatus,
          pendingStatus: null,
          pendingCount: 0,
          lastUpdatedAtUtc: nowUtc,
        },
        note: `Confirmed ${rawStatus} on ${count} consecutive checks.`,
      };
    }
    return {
      status: current,
      nextState: {
        currentStatus: current,
        pendingStatus: rawStatus,
        pendingCount: count,
        lastUpdatedAtUtc: nowUtc,
      },
      note: `Holding ${current} pending 1 confirming check for ${rawStatus}.`,
    };
  }

  // Moving better (AT_RISK -> SAFE or CRITICAL -> AT_RISK or CRITICAL -> SAFE)
  let clearsDeadBand = false;
  if (rawStatus === 'SAFE') {
    clearsDeadBand =
      conservativeBufferMinutes !== null &&
      conservativeBufferMinutes >= safetyMarginMinutes + deadBand &&
      confidence >= RISK_CONFIG.safeConfidenceThreshold;
  } else if (rawStatus === 'AT_RISK') {
    clearsDeadBand = bestBufferMinutes !== null && bestBufferMinutes >= deadBand;
  }

  if (!clearsDeadBand) {
    return {
      status: current,
      nextState: {
        currentStatus: current,
        pendingStatus: null,
        pendingCount: 0,
        lastUpdatedAtUtc: nowUtc,
      },
      note:
        rawStatus === 'SAFE'
          ? `Holding ${current}: conservative buffer needs +${safetyMarginMinutes + deadBand}m (+${deadBand}m dead band).`
          : `Holding ${current}: best-case buffer needs +${deadBand}m dead band to step down.`,
    };
  }

  const count = previous.pendingStatus === rawStatus ? previous.pendingCount + 1 : 1;
  if (count >= RISK_CONFIG.recoveryConfirmEvaluations) {
    return {
      status: rawStatus,
      nextState: {
        currentStatus: rawStatus,
        pendingStatus: null,
        pendingCount: 0,
        lastUpdatedAtUtc: nowUtc,
      },
      note: `Recovered to ${rawStatus} after ${count} consecutive checks above dead band.`,
    };
  }

  return {
    status: current,
    nextState: {
      currentStatus: current,
      pendingStatus: rawStatus,
      pendingCount: count,
      lastUpdatedAtUtc: nowUtc,
    },
    note: `Confirming recovery to ${rawStatus} (${count}/${RISK_CONFIG.recoveryConfirmEvaluations}).`,
  };
}

function buildExplanation(params: {
  status: RiskStatus;
  trainNo: string;
  trainBNo: string;
  trainBDepIst: string;
  estimatedArrivalIst: string | null;
  delayMinutes: number | null;
  transfer: TransferRange;
  bestBuffer: number | null;
  conservativeBuffer: number | null;
  updateAgeMinutes: number | null;
  dataQuality: NormalizedTrainUpdate['dataQuality'];
  confidence: number;
}): { explanation: string; technicalReason: string } {
  const {
    status,
    trainBDepIst,
    estimatedArrivalIst,
    delayMinutes,
    transfer,
    bestBuffer,
    conservativeBuffer,
    updateAgeMinutes,
    dataQuality,
    confidence,
  } = params;

  const transferText = `${Math.round(transfer.minMinutes)}–${Math.round(transfer.maxMinutes)} minutes`;

  if (status === 'INSUFFICIENT_DATA') {
    if (dataQuality === 'OUTAGE' || !estimatedArrivalIst) {
      return {
        explanation:
          "Can't see the train right now. Live location updates are unavailable, so Fog Mode cannot confirm whether you can catch Train B. Do not assume you are safe.",
        technicalReason: `No usable estimated arrival (quality=${dataQuality}, confidence=${confidence}/100).`,
      };
    }
    const ageText = updateAgeMinutes !== null ? `${Math.round(updateAgeMinutes)} minutes old` : 'missing';
    return {
      explanation: `Can't see the train clearly. The last update is ${ageText} (confidence ${confidence}%). Please check station boards and avoid assuming the connection is safe.`,
      technicalReason: `Stale/low-confidence feed: age=${ageText}, confidence=${confidence}/100.`,
    };
  }

  const delayPhrase =
    delayMinutes !== null && delayMinutes > 2
      ? `running ${Math.round(delayMinutes)} minutes late`
      : delayMinutes !== null && delayMinutes < -1
        ? `running ${Math.abs(Math.round(delayMinutes))} minutes early`
        : 'running roughly on time';

  if (status === 'CRITICAL') {
    const best = bestBuffer !== null ? `${Math.round(bestBuffer)} min` : 'negative';
    return {
      explanation: `Your train is expected around ${estimatedArrivalIst} (${delayPhrase}). Even in the optimistic case, changing platforms takes ${transferText} and Train B leaves at ${trainBDepIst}. Prepare to take the next train.`,
      technicalReason: `Best-case buffer is ${best} (< 0m); conservative buffer is ${conservativeBuffer !== null ? Math.round(conservativeBuffer) : '--'}m.`,
    };
  }

  if (status === 'AT_RISK') {
    return {
      explanation: `Your train is expected around ${estimatedArrivalIst}. Changing platforms may take ${transferText} and Train B leaves at ${trainBDepIst}. You may make it only if everything goes well.`,
      technicalReason: `Best buffer ${bestBuffer !== null ? Math.round(bestBuffer) : '--'}m ≥ 0m, but conservative buffer ${conservativeBuffer !== null ? Math.round(conservativeBuffer) : '--'}m is below safety margin.`,
    };
  }

  return {
    explanation: `Your train is ${delayPhrase}, expected around ${estimatedArrivalIst}. With ${transferText} to change platforms, you have comfortable margin before Train B leaves at ${trainBDepIst}.`,
    technicalReason: `Conservative buffer ${conservativeBuffer !== null ? Math.round(conservativeBuffer) : '--'}m meets safety margin with ${confidence}% confidence.`,
  };
}

/**
 * Pure risk engine function implementing PRD Section 8 completely.
 * All timestamps are evaluated in UTC epoch milliseconds (safe across midnight rollover).
 */
export function evaluateJourneyRisk(input: RiskEngineInput): RiskEngineOutput {
  const { journey, station, update, nowUtc, previousDelayHistory = [], hysteresisState } = input;

  const nowMs = parseUtcMs(nowUtc) ?? Date.now();
  const updateMs = parseUtcMs(update.updateTimestampUtc);
  const updateAgeMinutes = updateMs !== null ? Math.max(0, round1((nowMs - updateMs) / 60_000)) : null;

  const scheduledArrMs = parseUtcMs(journey.trainA.scheduledArrivalUtc) ?? nowMs;
  const trainBDepMs = parseUtcMs(journey.trainB.scheduledDepartureUtc) ?? nowMs;
  const minutesUntilTrainBDeparture = round1((trainBDepMs - nowMs) / 60_000);

  const hasUsableEstimatedArrival =
    update.dataQuality !== 'OUTAGE' &&
    update.dataQuality !== 'MISSING' &&
    update.estimatedArrivalUtc !== null &&
    parseUtcMs(update.estimatedArrivalUtc) !== null;

  const estimatedArrMs = hasUsableEstimatedArrival ? parseUtcMs(update.estimatedArrivalUtc!) : null;
  const minutesUntilTrainAArrival =
    estimatedArrMs !== null
      ? round1((estimatedArrMs - nowMs) / 60_000)
      : round1((scheduledArrMs - nowMs) / 60_000);

  const delayMinutes =
    update.delayMinutes !== null && Number.isFinite(update.delayMinutes)
      ? round1(update.delayMinutes)
      : estimatedArrMs !== null
        ? round1((estimatedArrMs - scheduledArrMs) / 60_000)
        : null;

  const { trend, trendPenalty } = computeDelayTrend(previousDelayHistory, delayMinutes);

  const stalenessPenaltyMinutes =
    updateAgeMinutes !== null && updateAgeMinutes > RISK_CONFIG.sigmaStalenessGraceMinutes
      ? Math.min(
          RISK_CONFIG.sigmaStalenessMaxMinutes,
          round1(
            (updateAgeMinutes - RISK_CONFIG.sigmaStalenessGraceMinutes) *
              RISK_CONFIG.sigmaStalenessPerMinute,
          ),
        )
      : 0;

  const trainAPlatform = update.platform ?? null;
  const trainBPlatform = update.trainBPlatform ?? journey.trainB.platform ?? null;
  const platformKnown = Boolean(trainAPlatform && trainBPlatform);

  // If platform changed sharply to a far platform (e.g., >= PF 8 vs <= PF 3), reflect realistic extra walk
  const pfA = trainAPlatform ? parseInt(trainAPlatform, 10) : NaN;
  const pfB = trainBPlatform ? parseInt(trainBPlatform, 10) : NaN;
  const farPlatformPenalty =
    Number.isFinite(pfA) && Number.isFinite(pfB) && Math.abs(pfA - pfB) >= 6 ? 4 : 0;

  const transfer = computeTransferRange(
    station,
    platformKnown,
    journey.preferences.pace,
    journey.preferences.needsStepFree,
    farPlatformPenalty,
  );

  const confidenceBreakdown = computeConfidence({
    updateAgeMinutes,
    platformKnown,
    providerReliability: update.providerReliability,
    missingFields: update.missingFields,
    hasEstimatedArrival: hasUsableEstimatedArrival,
  });

  const confidence = confidenceBreakdown.total;
  const fogDensity = round1(Math.min(1, Math.max(0, 1 - confidence / 100)) * 10) / 10;

  let sigmaMinutes: number | null = null;
  let bestArrivalUtc: string | null = null;
  let conservativeArrivalUtc: string | null = null;
  let bestBufferMinutes: number | null = null;
  let nominalBufferMinutes: number | null = null;
  let conservativeBufferMinutes: number | null = null;

  if (hasUsableEstimatedArrival && update.estimatedArrivalUtc) {
    const effectiveDelay = Math.max(0, delayMinutes ?? 0);
    sigmaMinutes = round1(
      RISK_CONFIG.sigmaBaseMinutes +
        RISK_CONFIG.sigmaDelayFactor * effectiveDelay +
        trendPenalty +
        stalenessPenaltyMinutes,
    );

    bestArrivalUtc = addMinutesUtc(
      update.estimatedArrivalUtc,
      -sigmaMinutes * RISK_CONFIG.bestCaseSigmaMultiplier,
    );
    conservativeArrivalUtc = addMinutesUtc(
      update.estimatedArrivalUtc,
      sigmaMinutes * RISK_CONFIG.conservativeSigmaMultiplier,
    );

    bestBufferMinutes = round1(
      diffMinutes(journey.trainB.scheduledDepartureUtc, bestArrivalUtc) - transfer.minMinutes,
    );
    nominalBufferMinutes = round1(
      diffMinutes(journey.trainB.scheduledDepartureUtc, update.estimatedArrivalUtc) -
        transfer.midpointMinutes,
    );
    conservativeBufferMinutes = round1(
      diffMinutes(journey.trainB.scheduledDepartureUtc, conservativeArrivalUtc) -
        transfer.maxMinutes,
    );
  }

  const safetyMarginMinutes =
    station.transfer.safetyMarginMinutes ?? RISK_CONFIG.defaultSafetyMarginMinutes;

  const rawStatus = evaluateRawStatus({
    hasUsableEstimatedArrival,
    updateAgeMinutes,
    minutesUntilTrainAArrival,
    confidence,
    bestBufferMinutes,
    conservativeBufferMinutes,
    safetyMarginMinutes,
  });

  const fromStatus: RiskStatus = hysteresisState?.currentStatus ?? rawStatus;
  const hysteresis = applyHysteresis({
    rawStatus,
    previous: hysteresisState,
    bestBufferMinutes,
    conservativeBufferMinutes,
    safetyMarginMinutes,
    confidence,
    nowUtc,
  });

  const status = hysteresis.status;
  const transitionOccurred = Boolean(hysteresisState && status !== fromStatus);

  const { explanation, technicalReason } = buildExplanation({
    status,
    trainNo: journey.trainA.trainNo,
    trainBNo: journey.trainB.trainNo,
    trainBDepIst: formatIstTime(journey.trainB.scheduledDepartureUtc),
    estimatedArrivalIst: hasUsableEstimatedArrival ? formatIstTime(update.estimatedArrivalUtc) : null,
    delayMinutes,
    transfer,
    bestBuffer: bestBufferMinutes,
    conservativeBuffer: conservativeBufferMinutes,
    updateAgeMinutes,
    dataQuality: update.dataQuality,
    confidence,
  });

  const evaluation: RiskEvaluation = {
    id: input.evaluationId ?? `eval-${journey.id}-${nowMs}`,
    journeyId: journey.id,
    evaluatedAtUtc: nowUtc,
    simulated: update.simulated,
    providerId: update.providerId,
    dataQuality: update.dataQuality,
    updateAgeMinutes,
    delayMinutes,
    trendPenaltyMinutes: trendPenalty,
    stalenessPenaltyMinutes,
    sigmaMinutes,
    bestArrivalUtc,
    estimatedArrivalUtc: hasUsableEstimatedArrival ? update.estimatedArrivalUtc : null,
    conservativeArrivalUtc,
    transfer,
    bestBufferMinutes,
    nominalBufferMinutes,
    conservativeBufferMinutes,
    safetyMarginMinutes,
    minutesUntilTrainBDeparture,
    minutesUntilTrainAArrival,
    confidence,
    confidenceBreakdown,
    fogDensity,
    rawStatus,
    status,
    hysteresisNote: hysteresis.note,
    trainAPlatform,
    trainBPlatform,
    currentPosition: update.currentPosition ?? null,
    currentStationName: update.currentStationName ?? null,
    progressRatio: clamp(update.progressRatio ?? 0.5, 0, 1),
    delayTrend: trend,
    explanation,
    technicalReason,
    inputsSnapshot: {
      trainAScheduledArrivalUtc: journey.trainA.scheduledArrivalUtc,
      trainBScheduledDepartureUtc: journey.trainB.scheduledDepartureUtc,
      pace: journey.preferences.pace,
      needsStepFree: journey.preferences.needsStepFree,
      providerReliability: update.providerReliability,
      missingFields: update.missingFields,
      conflictNote: update.conflictNote ?? null,
    },
  };

  return {
    evaluation,
    nextHysteresisState: hysteresis.nextState,
    transitionOccurred,
    fromStatus,
    toStatus: status,
  };
}
