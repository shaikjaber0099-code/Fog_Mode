import { z } from 'zod';

export type RiskStatus = 'SAFE' | 'AT_RISK' | 'CRITICAL' | 'INSUFFICIENT_DATA';

export type WalkingPace = 'relaxed' | 'normal' | 'quick';

export type AlertChannel = 'email_and_app' | 'in_app_only';

export type AlertUrgency = 'info' | 'warning' | 'urgent';

export type DeliveryStatus = 'delivered' | 'pending' | 'failed' | 'in_app_only' | 'suppressed';

export type DataQuality = 'GOOD' | 'DEGRADED' | 'STALE' | 'MISSING' | 'CONFLICT' | 'OUTAGE';

export type FeasibilityLabel = 'Comfortable' | 'Tight' | 'Unlikely';

export type TransferLabel = 'measured' | 'estimated';

export type SimSpeed = 1 | 5 | 20;

export type SimScenarioId =
  | 'on_time'
  | 'creeping_delay'
  | 'major_delay'
  | 'delay_recovery'
  | 'platform_change'
  | 'missing_platform'
  | 'stale_feed'
  | 'duplicate_conflict'
  | 'provider_outage';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface StationTransferConfig {
  baseWalkMinutes: number;
  platformKnownExtraMinutes: number;
  platformUnknownExtraMinutes: number;
  stepFreeExtraMinutes: number;
  safetyMarginMinutes: number;
  label: TransferLabel;
  walkingRadiusMeters: number;
  platformNotes: string;
}

export interface Station {
  code: string;
  name: string;
  state: string;
  coords: Coordinates;
  platforms: number;
  transfer: StationTransferConfig;
}

export interface TrainLeg {
  trainNo: string;
  trainName: string;
  fromCode: string;
  toCode: string;
  scheduledDepartureUtc: string;
  scheduledArrivalUtc: string;
  platform?: string | null;
}

export interface JourneyPreferences {
  pace: WalkingPace;
  needsStepFree: boolean;
  alertChannel: AlertChannel;
  email?: string;
}

export interface Journey {
  id: string;
  userId: string;
  trainA: TrainLeg;
  trainB: TrainLeg;
  interchangeCode: string;
  preferences: JourneyPreferences;
  status: RiskStatus;
  active: boolean;
  simulated: boolean;
  suppressedAlertCount: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface NormalizedTrainUpdate {
  trainNo: string;
  serviceDate: string; // YYYY-MM-DD (IST)
  scheduledArrivalUtc: string;
  estimatedArrivalUtc: string | null;
  delayMinutes: number | null;
  updateTimestampUtc: string;
  platform: string | null;
  trainBPlatform?: string | null;
  currentPosition?: Coordinates | null;
  currentStationName?: string | null;
  progressRatio?: number; // 0 to 1 along Train A route
  dataQuality: DataQuality;
  providerId: string;
  simulated: boolean;
  providerReliability: number; // 0..1
  missingFields: string[];
  conflictNote?: string | null;
  duplicateIgnored?: boolean;
  sequenceId?: string;
}

export interface TransferRange {
  minMinutes: number;
  maxMinutes: number;
  midpointMinutes: number;
  platformKnown: boolean;
  paceFactor: number;
  stepFreeExtra: number;
  label: TransferLabel;
}

export interface ConfidenceBreakdown {
  total: number; // 0..100
  stalenessPenalty: number; // up to 40
  platformUnknownPenalty: number; // 0 or 15
  providerUnreliabilityPenalty: number; // up to 20
  missingFieldsPenalty: number; // up to 20
}

export interface RiskEvaluation {
  id: string;
  journeyId: string;
  evaluatedAtUtc: string;
  simulated: boolean;
  providerId: string;
  dataQuality: DataQuality;
  updateAgeMinutes: number | null;
  delayMinutes: number | null;
  trendPenaltyMinutes: number;
  stalenessPenaltyMinutes: number;
  sigmaMinutes: number | null;
  bestArrivalUtc: string | null;
  estimatedArrivalUtc: string | null;
  conservativeArrivalUtc: string | null;
  transfer: TransferRange;
  bestBufferMinutes: number | null;
  nominalBufferMinutes: number | null;
  conservativeBufferMinutes: number | null;
  safetyMarginMinutes: number;
  minutesUntilTrainBDeparture: number;
  minutesUntilTrainAArrival: number | null;
  confidence: number; // 0..100
  confidenceBreakdown: ConfidenceBreakdown;
  fogDensity: number; // 0..1
  rawStatus: RiskStatus;
  status: RiskStatus; // post-hysteresis
  hysteresisNote: string | null;
  trainAPlatform: string | null;
  trainBPlatform: string | null;
  currentPosition: Coordinates | null;
  currentStationName: string | null;
  progressRatio: number;
  delayTrend: 'rising' | 'falling' | 'steady' | 'unknown';
  explanation: string;
  technicalReason: string;
  inputsSnapshot: {
    trainAScheduledArrivalUtc: string;
    trainBScheduledDepartureUtc: string;
    pace: WalkingPace;
    needsStepFree: boolean;
    providerReliability: number;
    missingFields: string[];
    conflictNote?: string | null;
  };
}

export interface HysteresisState {
  currentStatus: RiskStatus;
  pendingStatus: RiskStatus | null;
  pendingCount: number;
  lastUpdatedAtUtc: string | null;
}

export interface RiskTransition {
  id: string;
  journeyId: string;
  timestampUtc: string;
  fromStatus: RiskStatus;
  toStatus: RiskStatus;
  reason: string;
  conservativeBufferMinutes: number | null;
  bestBufferMinutes: number | null;
  confidence: number;
  simulated: boolean;
}

export type AlertTrigger =
  | 'transition_at_risk'
  | 'transition_critical'
  | 'buffer_worsened'
  | 'keep_watching'
  | 'insufficient_data'
  | 'recovery_safe'
  | 'platform_change';

export interface AlertRecord {
  id: string;
  journeyId: string;
  timestampUtc: string;
  fingerprint: string;
  trigger: AlertTrigger;
  status: RiskStatus;
  urgency: AlertUrgency;
  title: string;
  message: string;
  reason: string;
  isActionCard: boolean;
  actionInstruction?: string;
  inAppOnly: boolean;
  read: boolean;
  simulated: boolean;
  deliveryStatus: DeliveryStatus;
  topAlternative?: AlternativeTrain | null;
  conservativeBufferMinutes: number | null;
}

export interface DeliveryRecord {
  id: string;
  alertId: string;
  journeyId: string;
  channel: 'email' | 'in_app';
  status: 'delivered' | 'failed';
  attempts: number;
  lastAttemptAtUtc: string;
  recipient: string;
  errorMessage?: string;
  simulated: boolean;
}

export interface AlertDecisionResult {
  action: 'send' | 'suppress';
  alert: AlertRecord | null;
  suppressedReason?: string;
}

export interface AlternativeTrain {
  trainNo: string;
  trainName: string;
  fromCode: string;
  toCode: string;
  departureUtc: string;
  arrivalUtc: string;
  waitMinutes: number;
  durationMinutes: number;
  bufferMinutes: number;
  transferRangeMinutes: [number, number];
  feasibility: FeasibilityLabel;
  dataSource: string;
  freshnessMinutes: number;
  simulated: boolean;
  verificationLabel: 'Availability not verified';
  riskNote: string;
}

export interface ScheduledTrainOption {
  trainNo: string;
  trainName: string;
  fromCode: string;
  toCode: string;
  departureIst: string; // HH:mm
  arrivalIst: string;   // HH:mm
  dayOffset?: number;   // 1 if next day arrival
  platform?: string | null;
  typicalReliability: 'high' | 'moderate';
  notes?: string;
}

export interface SimulationScenarioMeta {
  id: SimScenarioId;
  name: string;
  tagline: string;
  description: string;
  expectedOutcome: string;
  isHero?: boolean;
}

export interface SimulationState {
  journeyId: string;
  active: boolean;
  scenario: SimScenarioId;
  speed: SimSpeed;
  startedAtUtc: string;
  elapsedSimMinutes: number;
  manualDelayOverride: number | null;
  staleFeedInjected: boolean;
  missingPlatformInjected: boolean;
  platformChangedInjected: boolean;
  providerOutageInjected: boolean;
  conflictInjected: boolean;
  lastTickUtc: string;
  tickCount: number;
  conflictsRecorded: number;
  duplicatesIgnored: number;
  statusNote: string;
}

export interface ProviderHealth {
  providerId: string;
  displayName: string;
  simulated: boolean;
  status: 'healthy' | 'degraded' | 'outage';
  successRate: number; // 0..1
  lastSuccessUtc: string | null;
  lastErrorUtc: string | null;
  latencyMs: number;
  notes: string;
}

export interface JourneyStatusPayload {
  journey: Journey;
  evaluation: RiskEvaluation;
  simulation: SimulationState | null;
  providerHealth: ProviderHealth;
  serverTimeUtc: string;
  simulated: boolean;
}

export interface JourneyHistoryPayload {
  journeyId: string;
  evaluations: RiskEvaluation[];
  transitions: RiskTransition[];
  simulated: boolean;
}

export interface JourneyAlertsPayload {
  journeyId: string;
  alerts: AlertRecord[];
  deliveries: DeliveryRecord[];
  suppressedCount: number;
  simulated: boolean;
}

// ---------------------------------------------------------------------------
// Zod validation schemas
// ---------------------------------------------------------------------------

export const WalkingPaceSchema = z.enum(['relaxed', 'normal', 'quick']);
export const AlertChannelSchema = z.enum(['email_and_app', 'in_app_only']);
export const SimSpeedSchema = z.union([z.literal(1), z.literal(5), z.literal(20)]);
export const SimScenarioSchema = z.enum([
  'on_time',
  'creeping_delay',
  'major_delay',
  'delay_recovery',
  'platform_change',
  'missing_platform',
  'stale_feed',
  'duplicate_conflict',
  'provider_outage',
]);

export const TrainLegSchema = z.object({
  trainNo: z.string().trim().min(2).max(10),
  trainName: z.string().trim().min(2).max(80),
  fromCode: z.string().trim().min(2).max(6).transform((s) => s.toUpperCase()),
  toCode: z.string().trim().min(2).max(6).transform((s) => s.toUpperCase()),
  scheduledDepartureUtc: z.string().datetime(),
  scheduledArrivalUtc: z.string().datetime(),
  platform: z.string().trim().max(10).nullable().optional(),
});

export const PreferencesSchema = z.object({
  pace: WalkingPaceSchema,
  needsStepFree: z.boolean().default(false),
  alertChannel: AlertChannelSchema.default('email_and_app'),
  email: z.string().trim().email().optional().or(z.literal('')),
});

export const CreateJourneySchema = z.object({
  trainA: TrainLegSchema,
  trainB: TrainLegSchema,
  interchangeCode: z.string().trim().min(2).max(6).transform((s) => s.toUpperCase()),
  preferences: PreferencesSchema,
});

export const PatchJourneySchema = z.object({
  preferences: PreferencesSchema.partial().optional(),
  active: z.boolean().optional(),
  trainA: TrainLegSchema.partial().optional(),
  trainB: TrainLegSchema.partial().optional(),
});

export const SimScenarioRequestSchema = z.object({
  journeyId: z.string().trim().min(1),
  scenario: SimScenarioSchema,
  speed: SimSpeedSchema.optional(),
  resetElapsed: z.boolean().optional(),
});

export const SimInjectRequestSchema = z.object({
  journeyId: z.string().trim().min(1),
  manualDelayMinutes: z.number().min(0).max(240).nullable().optional(),
  staleFeed: z.boolean().optional(),
  missingPlatform: z.boolean().optional(),
  platformChanged: z.boolean().optional(),
  providerOutage: z.boolean().optional(),
  conflict: z.boolean().optional(),
  speed: SimSpeedSchema.optional(),
  advanceMinutes: z.number().min(0).max(60).optional(),
});
