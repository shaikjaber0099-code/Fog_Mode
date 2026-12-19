import { parseUtcMs } from './time.js';
import type {
  Journey,
  NormalizedTrainUpdate,
  ProviderHealth,
  ScheduledTrainOption,
} from './types.js';
import { SEED_TRAINS } from './seed.js';

/**
 * Provider interface required by PRD Section 10.
 * Allows swapping SimulationProvider with AuthorizedRailwayApiProvider cleanly.
 */
export interface TrainDataProvider {
  readonly providerId: string;
  readonly displayName: string;
  readonly simulated: boolean;
  getTrainStatus(
    trainNo: string,
    date: string,
    context?: { journey?: Journey; nowUtc?: string },
  ): Promise<NormalizedTrainUpdate>;
  getTrainsBetween(from: string, to: string, date: string): Promise<ScheduledTrainOption[]>;
  getHealth(nowUtc: string): ProviderHealth;
}

export interface IngestionResult {
  accepted: boolean;
  update: NormalizedTrainUpdate | null;
  reason?: string;
  duplicateIgnored?: boolean;
  conflictRecorded?: boolean;
}

/**
 * Ingestion hygiene rules per PRD Section 10:
 * - Reject invalid payloads
 * - Detect missing fields
 * - Ignore duplicate sequence IDs
 * - Prefer newer update timestamp on conflict and record conflict note
 */
export function ingestTrainUpdate(
  incoming: NormalizedTrainUpdate,
  existing: NormalizedTrainUpdate[],
): IngestionResult {
  if (!incoming.trainNo || !incoming.providerId || parseUtcMs(incoming.updateTimestampUtc) === null) {
    return { accepted: false, update: null, reason: 'Invalid payload: missing trainNo, providerId, or valid timestamp.' };
  }

  // Detect missing fields honestly
  const missing = new Set(incoming.missingFields ?? []);
  if (!incoming.estimatedArrivalUtc) missing.add('estimatedArrivalUtc');
  if (!incoming.platform) missing.add('platform');
  if (incoming.delayMinutes === null || incoming.delayMinutes === undefined) missing.add('delayMinutes');

  const normalized: NormalizedTrainUpdate = {
    ...incoming,
    missingFields: Array.from(missing),
  };

  // Ignore duplicates with same sequenceId
  if (normalized.sequenceId) {
    const dup = existing.find((e) => e.sequenceId && e.sequenceId === normalized.sequenceId);
    if (dup) {
      return {
        accepted: false,
        update: dup,
        duplicateIgnored: true,
        reason: `Duplicate update sequence ${normalized.sequenceId} ignored.`,
      };
    }
  }

  // Detect conflicts against latest accepted update
  const latest = existing
    .slice()
    .sort((a, b) => (parseUtcMs(b.updateTimestampUtc) ?? 0) - (parseUtcMs(a.updateTimestampUtc) ?? 0))[0];

  if (latest) {
    const inMs = parseUtcMs(normalized.updateTimestampUtc) ?? 0;
    const latestMs = parseUtcMs(latest.updateTimestampUtc) ?? 0;
    const delayDiff =
      normalized.delayMinutes !== null && latest.delayMinutes !== null
        ? Math.abs(normalized.delayMinutes - latest.delayMinutes)
        : 0;

    if (inMs < latestMs) {
      return {
        accepted: false,
        update: latest,
        conflictRecorded: true,
        reason: `Older conflicting update (${normalized.delayMinutes}m) rejected in favor of newer (${latest.delayMinutes}m).`,
      };
    }

    if (delayDiff >= 12 && inMs - latestMs < 3 * 60_000) {
      return {
        accepted: true,
        update: {
          ...normalized,
          dataQuality: normalized.dataQuality === 'GOOD' ? 'CONFLICT' : normalized.dataQuality,
          conflictNote: `Conflicting delay report resolved: kept newer ${normalized.delayMinutes}m over previous ${latest.delayMinutes}m.`,
        },
        conflictRecorded: true,
      };
    }
  }

  return { accepted: true, update: normalized };
}

/**
 * Placeholder adapter for an authorized live railway API (PRD Section 10).
 * Never runs silently without explicit credentials and authorization.
 */
export class AuthorizedRailwayApiProvider implements TrainDataProvider {
  readonly providerId = 'authorized-railway-api';
  readonly displayName = 'Authorized Railway API (not configured)';
  readonly simulated = false;

  async getTrainStatus(trainNo: string, date: string): Promise<NormalizedTrainUpdate> {
    throw new Error(
      `AuthorizedRailwayApiProvider is not configured for ${trainNo} on ${date}. Supply credentials and authorization flag to enable live feeds.`,
    );
  }

  async getTrainsBetween(from: string, to: string, _date: string): Promise<ScheduledTrainOption[]> {
    return SEED_TRAINS.filter((t) => t.fromCode === from && t.toCode === to);
  }

  getHealth(nowUtc: string): ProviderHealth {
    return {
      providerId: this.providerId,
      displayName: this.displayName,
      simulated: false,
      status: 'outage',
      successRate: 0,
      lastSuccessUtc: null,
      lastErrorUtc: nowUtc,
      latencyMs: 0,
      notes: 'Placeholder adapter only. No official live credentials configured.',
    };
  }
}
