import { getRoutePolyline, interpolateAlongPolyline, SEED_TRAINS, stationNameAtRatio } from './seed.js';
import { addMinutesUtc, getIstDateString } from './time.js';
import type { TrainDataProvider } from './provider.js';
import type {
  Journey,
  NormalizedTrainUpdate,
  ProviderHealth,
  ScheduledTrainOption,
  SimScenarioId,
  SimSpeed,
  SimulationState,
} from './types.js';

export function createInitialSimulationState(
  journeyId: string,
  nowUtc: string,
  scenario: SimScenarioId = 'creeping_delay',
  speed: SimSpeed = 5,
): SimulationState {
  return {
    journeyId,
    active: true,
    scenario,
    speed,
    startedAtUtc: nowUtc,
    elapsedSimMinutes: 0,
    manualDelayOverride: null,
    staleFeedInjected: scenario === 'stale_feed',
    missingPlatformInjected: scenario === 'missing_platform',
    platformChangedInjected: scenario === 'platform_change',
    providerOutageInjected: scenario === 'provider_outage',
    conflictInjected: scenario === 'duplicate_conflict',
    lastTickUtc: nowUtc,
    tickCount: 0,
    conflictsRecorded: 0,
    duplicatesIgnored: 0,
    statusNote: `Running SIMULATED scenario: ${scenario}`,
  };
}

/**
 * Computes the deterministic simulated train delay, platform, freshness, and
 * data quality for the given SimulationState. Used both by the backend
 * Monitor/local server and unit tests.
 */
export function buildSimulatedUpdate(
  journey: Journey,
  sim: SimulationState,
  nowUtc: string,
): NormalizedTrainUpdate {
  const t = sim.elapsedSimMinutes; // minutes since scenario start
  let delayMinutes: number | null = 4;
  let updateAgeMinutes = 1;
  let trainAPlatform: string | null = journey.trainA.platform ?? '1';
  let trainBPlatform: string | null = journey.trainB.platform ?? '4';
  let dataQuality: NormalizedTrainUpdate['dataQuality'] = 'GOOD';
  let providerReliability = 0.96;
  let missingFields: string[] = [];
  let conflictNote: string | null = null;
  let sequenceId = `${journey.id}-${sim.scenario}-tick-${sim.tickCount}`;

  switch (sim.scenario) {
    case 'on_time': {
      delayMinutes = Math.round((Math.sin(t / 5) + 1) * 1.5); // 0..3m
      break;
    }

    case 'creeping_delay': {
      // Hero demo curve:
      // 0..4m: 4m late (SAFE, clear dawn)
      // 5..14m: ramps 18 -> 35m (AT_RISK, rising haze; matches PRD 8.6 at 35m!)
      // 15m+: ramps 45 -> 58m (CRITICAL, red-amber signal & alternatives!)
      if (t < 3) {
        delayMinutes = 4 + t;
      } else if (t < 6) {
        delayMinutes = 14 + (t - 3) * 5; // 14, 19, 24
      } else if (t < 11) {
        delayMinutes = 30 + (t - 6) * 2; // 30, 32, 34, 36, 38
        trainAPlatform = null; // platform unannounced around Vijayawada -> 12-20m walk!
        missingFields = ['platform'];
      } else {
        delayMinutes = Math.min(62, 45 + (t - 11) * 2); // 45+ => best buffer < 0 => CRITICAL
        trainAPlatform = null;
        missingFields = ['platform'];
      }
      break;
    }

    case 'major_delay': {
      delayMinutes = 52 + Math.min(18, Math.floor(t / 2));
      break;
    }

    case 'delay_recovery': {
      // Starts AT_RISK (32m late) and steadily recovers to 5m late to showcase hysteresis
      delayMinutes = Math.max(5, Math.round(32 - t * 2.2));
      break;
    }

    case 'platform_change': {
      delayMinutes = 16;
      trainAPlatform = '1';
      trainBPlatform = t >= 2 ? '10' : '1'; // huge jump across junction
      break;
    }

    case 'missing_platform': {
      delayMinutes = 20;
      trainAPlatform = null;
      missingFields = ['platform'];
      dataQuality = 'DEGRADED';
      break;
    }

    case 'stale_feed': {
      delayMinutes = 24;
      updateAgeMinutes = Math.min(28, 12 + t * 0.5);
      dataQuality = 'STALE';
      providerReliability = 0.62;
      break;
    }

    case 'duplicate_conflict': {
      const cycle = sim.tickCount % 3;
      if (cycle === 1) {
        // Same sequence ID simulates duplicate
        sequenceId = `${journey.id}-${sim.scenario}-tick-${sim.tickCount - 1}`;
        delayMinutes = 18;
      } else if (cycle === 2) {
        delayMinutes = 36;
        conflictNote = 'Upstream feed reported 18m then 36m within 2 minutes; kept newer 36m reading.';
        dataQuality = 'CONFLICT';
      } else {
        delayMinutes = 18;
      }
      break;
    }

    case 'provider_outage': {
      delayMinutes = null;
      dataQuality = 'OUTAGE';
      providerReliability = 0.2;
      missingFields = ['estimatedArrivalUtc', 'delayMinutes', 'platform'];
      trainAPlatform = null;
      break;
    }
  }

  // Apply explicit control panel injections on top of scenario
  if (sim.manualDelayOverride !== null) {
    delayMinutes = sim.manualDelayOverride;
    if (dataQuality === 'OUTAGE') dataQuality = 'GOOD';
  }
  if (sim.missingPlatformInjected) {
    trainAPlatform = null;
    if (!missingFields.includes('platform')) missingFields.push('platform');
  }
  if (sim.platformChangedInjected) {
    trainAPlatform = '1';
    trainBPlatform = '10';
  }
  if (sim.staleFeedInjected) {
    updateAgeMinutes = Math.max(updateAgeMinutes, 14);
    dataQuality = 'STALE';
    providerReliability = Math.min(providerReliability, 0.55);
  }
  if (sim.providerOutageInjected) {
    delayMinutes = null;
    dataQuality = 'OUTAGE';
    providerReliability = 0.15;
    trainAPlatform = null;
    missingFields = ['estimatedArrivalUtc', 'delayMinutes', 'platform'];
  }
  if (sim.conflictInjected && dataQuality !== 'OUTAGE') {
    dataQuality = 'CONFLICT';
    conflictNote = 'Simulated conflict injected: conflicting delay readings reconciled using newest timestamp.';
  }

  const estimatedArrivalUtc =
    delayMinutes !== null ? addMinutesUtc(journey.trainA.scheduledArrivalUtc, delayMinutes) : null;

  const updateTimestampUtc = addMinutesUtc(nowUtc, -updateAgeMinutes);

  // Interpolate visual map position between boarding and interchange (60% -> 94%)
  const progressRatio = Math.min(0.96, 0.58 + (t / 60) * 0.36);
  const polyline = getRoutePolyline(journey.trainA.fromCode, journey.trainA.toCode);
  const currentPosition = dataQuality === 'OUTAGE' ? null : interpolateAlongPolyline(polyline, progressRatio);
  const currentStationName =
    dataQuality === 'OUTAGE'
      ? 'Last known position unavailable'
      : stationNameAtRatio(journey.trainA.fromCode, journey.trainA.toCode, progressRatio);

  return {
    trainNo: journey.trainA.trainNo,
    serviceDate: getIstDateString(journey.trainA.scheduledArrivalUtc),
    scheduledArrivalUtc: journey.trainA.scheduledArrivalUtc,
    estimatedArrivalUtc,
    delayMinutes,
    updateTimestampUtc,
    platform: trainAPlatform,
    trainBPlatform,
    currentPosition,
    currentStationName,
    progressRatio,
    dataQuality,
    providerId: 'simulation-provider-v1',
    simulated: true,
    providerReliability,
    missingFields,
    conflictNote,
    sequenceId,
  };
}

/**
 * Default SIMULATED provider used for the demo and local mock mode.
 * Always flags `simulated: true`.
 */
export class SimulationProvider implements TrainDataProvider {
  readonly providerId = 'simulation-provider-v1';
  readonly displayName = 'Fog Mode Simulator (SIMULATED)';
  readonly simulated = true;

  private lastState: SimulationState | null = null;

  async getTrainStatus(
    trainNo: string,
    date: string,
    context?: { journey?: Journey; nowUtc?: string; simState?: SimulationState },
  ): Promise<NormalizedTrainUpdate> {
    const nowUtc = context?.nowUtc ?? new Date().toISOString();
    if (context?.journey && context?.simState) {
      this.lastState = context.simState;
      return buildSimulatedUpdate(context.journey, context.simState, nowUtc);
    }

    const scheduledArrivalUtc = addMinutesUtc(nowUtc, 25);
    return {
      trainNo,
      serviceDate: date,
      scheduledArrivalUtc,
      estimatedArrivalUtc: addMinutesUtc(scheduledArrivalUtc, 6),
      delayMinutes: 6,
      updateTimestampUtc: addMinutesUtc(nowUtc, -1),
      platform: '1',
      trainBPlatform: '4',
      dataQuality: 'GOOD',
      providerId: this.providerId,
      simulated: true,
      providerReliability: 0.96,
      missingFields: [],
      progressRatio: 0.72,
    };
  }

  async getTrainsBetween(from: string, to: string, _date: string): Promise<ScheduledTrainOption[]> {
    return SEED_TRAINS.filter((t) => t.fromCode === from && t.toCode === to);
  }

  getHealth(nowUtc: string): ProviderHealth {
    const sim = this.lastState;
    if (sim?.providerOutageInjected || sim?.scenario === 'provider_outage') {
      return {
        providerId: this.providerId,
        displayName: this.displayName,
        simulated: true,
        status: 'outage',
        successRate: 0.15,
        lastSuccessUtc: addMinutesUtc(nowUtc, -22),
        lastErrorUtc: nowUtc,
        latencyMs: 0,
        notes: 'SIMULATED outage active — upstream returning empty arrival estimates.',
      };
    }
    if (sim?.staleFeedInjected || sim?.scenario === 'stale_feed') {
      return {
        providerId: this.providerId,
        displayName: this.displayName,
        simulated: true,
        status: 'degraded',
        successRate: 0.62,
        lastSuccessUtc: addMinutesUtc(nowUtc, -14),
        lastErrorUtc: nowUtc,
        latencyMs: 1420,
        notes: 'SIMULATED stale feed — update age exceeds 10 minutes.',
      };
    }
    return {
      providerId: this.providerId,
      displayName: this.displayName,
      simulated: true,
      status: 'healthy',
      successRate: 0.96,
      lastSuccessUtc: nowUtc,
      lastErrorUtc: null,
      latencyMs: 84,
      notes: 'All readings are SIMULATED. Switch to AuthorizedRailwayApiProvider only with live credentials.',
    };
  }
}
