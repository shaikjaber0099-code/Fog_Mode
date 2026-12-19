import type { WalkingPace } from './types.js';

/**
 * All risk and alert engine constants live here so they are transparent,
 * configurable, and shared identically between backend Lambdas, local mock
 * server, and UI explanations.
 */
export const RISK_CONFIG = {
  // Sigma formula: 2 + 0.1 * delay + trendPenalty + stalenessPenalty
  sigmaBaseMinutes: 2,
  sigmaDelayFactor: 0.1,
  sigmaTrendPenaltyMinutes: 3,
  sigmaStalenessGraceMinutes: 3,
  sigmaStalenessPerMinute: 1,
  sigmaStalenessMaxMinutes: 10,

  // Arrival range multipliers
  bestCaseSigmaMultiplier: 1.0,
  conservativeSigmaMultiplier: 1.5,

  // Default station transfer values if station config misses a field
  defaultSafetyMarginMinutes: 5,
  defaultPlatformKnownExtraMinutes: 2,
  defaultPlatformUnknownExtraMinutes: 8,
  defaultStepFreeExtraMinutes: 5,

  // Passenger pace multipliers
  paceFactors: {
    relaxed: 1.25,
    normal: 1.0,
    quick: 0.85,
  } satisfies Record<WalkingPace, number>,

  // Confidence penalties (0..100 scale)
  confidenceBase: 100,
  confidenceStalenessGraceMinutes: 2,
  confidenceStalenessPerMinute: 4,
  confidenceStalenessMaxPenalty: 40,
  confidencePlatformUnknownPenalty: 15,
  confidenceProviderUnreliabilityMaxPenalty: 20,
  confidenceMissingFieldsMaxPenalty: 20,

  // Status thresholds
  insufficientStaleAgeMinutes: 10,
  insufficientNearArrivalWindowMinutes: 90,
  insufficientConfidenceThreshold: 30,
  safeConfidenceThreshold: 50,

  // Hysteresis rules
  hysteresisDeadBandMinutes: 3,
  atRiskConfirmEvaluations: 2, // immediate for CRITICAL, 1 confirming eval (2 total) for AT_RISK
  recoveryConfirmEvaluations: 2, // 2 consecutive evaluations exceeding threshold + dead band

  // Alert engine rules (Section 8.5)
  bufferWorsenThresholdMinutes: 8,
  bufferWorsenCooldownMinutes: 10,
  keepWatchingConservativeThresholdMinutes: 15,
  insufficientAlertWindowMinutes: 60,
  insufficientAlertRepeatMinutes: 20,
  platformChangeMinDeltaMinutes: 3,
  timeToActThresholdMinutes: 20,
  dedupBucketMinutes: 5,
  maxDeliveryRetries: 3,

  // Alternatives window
  alternativesWindowHours: 8,
} as const;
