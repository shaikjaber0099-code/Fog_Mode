import { describe, expect, it } from 'vitest';
import {
  addMinutesUtc,
  buildDemoJourney,
  evaluateJourneyRisk,
  istTimeToUtc,
  STATION_BY_CODE,
  type NormalizedTrainUpdate,
} from '../index.js';

const bza = STATION_BY_CODE['BZA'];

function baseUpdate(overrides: Partial<NormalizedTrainUpdate> = {}): NormalizedTrainUpdate {
  const sched = istTimeToUtc('2026-12-19', '18:00');
  const now = istTimeToUtc('2026-12-19', '17:35');
  return {
    trainNo: '12728',
    serviceDate: '2026-12-19',
    scheduledArrivalUtc: sched,
    estimatedArrivalUtc: addMinutesUtc(sched, 5),
    delayMinutes: 5,
    updateTimestampUtc: addMinutesUtc(now, -1),
    platform: '1',
    trainBPlatform: '4',
    dataQuality: 'GOOD',
    providerId: 'simulation-provider-v1',
    simulated: true,
    providerReliability: 1,
    missingFields: [],
    ...overrides,
  };
}

describe('riskEngine', () => {
  it('matches PRD Section 8.6 worked example (35m late -> AT_RISK, 45m late -> CRITICAL)', () => {
    const nowUtc = istTimeToUtc('2026-12-19', '17:35');
    const journey = {
      ...buildDemoJourney(nowUtc),
      trainA: {
        trainNo: '12728',
        trainName: 'Godavari Express',
        fromCode: 'SC',
        toCode: 'BZA',
        scheduledDepartureUtc: istTimeToUtc('2026-12-19', '12:20'),
        scheduledArrivalUtc: istTimeToUtc('2026-12-19', '18:00'),
        platform: null,
      },
      trainB: {
        trainNo: '12622',
        trainName: 'Tamil Nadu Express',
        fromCode: 'BZA',
        toCode: 'MAS',
        scheduledDepartureUtc: istTimeToUtc('2026-12-19', '18:45'),
        scheduledArrivalUtc: istTimeToUtc('2026-12-20', '01:05'),
        platform: '4',
      },
    };

    // Delay 35m, platform unknown -> transfer 12-20m
    const res35 = evaluateJourneyRisk({
      journey,
      station: bza,
      nowUtc,
      update: baseUpdate({
        scheduledArrivalUtc: istTimeToUtc('2026-12-19', '18:00'),
        estimatedArrivalUtc: istTimeToUtc('2026-12-19', '18:35'),
        delayMinutes: 35,
        platform: null,
        missingFields: ['platform'],
      }),
    });

    expect(res35.evaluation.transfer.minMinutes).toBe(12);
    expect(res35.evaluation.transfer.maxMinutes).toBe(20);
    expect(res35.evaluation.sigmaMinutes).toBeCloseTo(5.5, 1);
    expect(res35.evaluation.bestBufferMinutes).toBeGreaterThan(0); // ~+3.5 (rounds ~+4)
    expect(res35.evaluation.conservativeBufferMinutes).toBeLessThan(-15); // ~-18.3 (rounds ~-19)
    expect(res35.evaluation.status).toBe('AT_RISK');
    expect(res35.evaluation.confidence).toBe(85); // 100 - 15 (platform unknown)
    expect(res35.evaluation.fogDensity).toBeCloseTo(0.15, 2);

    // Next update: delay 45m, estimated 18:45 -> best buffer < 0 -> CRITICAL
    const res45 = evaluateJourneyRisk({
      journey,
      station: bza,
      nowUtc,
      previousDelayHistory: [25, 35],
      hysteresisState: res35.nextHysteresisState,
      update: baseUpdate({
        scheduledArrivalUtc: istTimeToUtc('2026-12-19', '18:00'),
        estimatedArrivalUtc: istTimeToUtc('2026-12-19', '18:45'),
        delayMinutes: 45,
        platform: null,
        missingFields: ['platform'],
      }),
    });

    expect(res45.evaluation.bestBufferMinutes).toBeLessThan(0);
    expect(res45.evaluation.status).toBe('CRITICAL');
    expect(res45.transitionOccurred).toBe(true);
    expect(res45.fromStatus).toBe('AT_RISK');
    expect(res45.toStatus).toBe('CRITICAL');
  });

  it('never returns SAFE when update is stale (>10m old) within 90m of arrival', () => {
    const nowUtc = istTimeToUtc('2026-12-19', '17:35');
    const journey = buildDemoJourney(nowUtc);
    const stale = baseUpdate({
      scheduledArrivalUtc: journey.trainA.scheduledArrivalUtc,
      estimatedArrivalUtc: journey.trainA.scheduledArrivalUtc, // 0 delay!
      delayMinutes: 0,
      updateTimestampUtc: addMinutesUtc(nowUtc, -14),
      dataQuality: 'STALE',
      providerReliability: 0.9,
    });

    const res = evaluateJourneyRisk({ journey, station: bza, nowUtc, update: stale });
    expect(res.evaluation.status).toBe('INSUFFICIENT_DATA');
    expect(res.evaluation.fogDensity).toBeGreaterThanOrEqual(0.4);
    expect(res.evaluation.explanation.toLowerCase()).not.toContain('comfortable');
  });

  it('handles midnight rollover correctly in UTC/IST', () => {
    const nowUtc = istTimeToUtc('2026-12-19', '23:20');
    const journey = {
      ...buildDemoJourney(nowUtc),
      trainA: {
        trainNo: '12728',
        trainName: 'Night Express',
        fromCode: 'SC',
        toCode: 'BZA',
        scheduledDepartureUtc: istTimeToUtc('2026-12-19', '18:00'),
        scheduledArrivalUtc: istTimeToUtc('2026-12-19', '23:50'),
        platform: '1',
      },
      trainB: {
        trainNo: '12841',
        trainName: 'Coromandel Express',
        fromCode: 'BZA',
        toCode: 'MAS',
        scheduledDepartureUtc: istTimeToUtc('2026-12-20', '00:55'), // next day!
        scheduledArrivalUtc: istTimeToUtc('2026-12-20', '07:15'),
        platform: '4',
      },
    };

    const res = evaluateJourneyRisk({
      journey,
      station: bza,
      nowUtc,
      update: baseUpdate({
        scheduledArrivalUtc: istTimeToUtc('2026-12-19', '23:50'),
        estimatedArrivalUtc: istTimeToUtc('2026-12-20', '00:00'), // crosses midnight!
        delayMinutes: 10,
        updateTimestampUtc: addMinutesUtc(nowUtc, -1),
      }),
    });

    expect(res.evaluation.status).toBe('SAFE');
    expect(res.evaluation.nominalBufferMinutes).toBeGreaterThan(35);
  });

  it('applies hysteresis: AT_RISK needs 1 confirming check, SAFE recovery needs 2 checks + 3m dead band', () => {
    const nowUtc = istTimeToUtc('2026-12-19', '17:35');
    const journey = {
      ...buildDemoJourney(nowUtc),
      trainA: {
        trainNo: '12728',
        trainName: 'Godavari Express',
        fromCode: 'SC',
        toCode: 'BZA',
        scheduledDepartureUtc: istTimeToUtc('2026-12-19', '12:20'),
        scheduledArrivalUtc: istTimeToUtc('2026-12-19', '18:00'),
        platform: '1',
      },
      trainB: {
        trainNo: '12622',
        trainName: 'Tamil Nadu Express',
        fromCode: 'BZA',
        toCode: 'MAS',
        scheduledDepartureUtc: istTimeToUtc('2026-12-19', '18:45'),
        scheduledArrivalUtc: istTimeToUtc('2026-12-20', '01:05'),
        platform: '4',
      },
    };

    const atRiskUpdate = baseUpdate({
      scheduledArrivalUtc: istTimeToUtc('2026-12-19', '18:00'),
      estimatedArrivalUtc: istTimeToUtc('2026-12-19', '18:28'),
      delayMinutes: 28,
      updateTimestampUtc: addMinutesUtc(nowUtc, -1),
    });

    const startState = {
      currentStatus: 'SAFE' as const,
      pendingStatus: null,
      pendingCount: 0,
      lastUpdatedAtUtc: nowUtc,
    };

    // First AT_RISK reading holds SAFE
    const eval1 = evaluateJourneyRisk({
      journey,
      station: bza,
      nowUtc,
      update: atRiskUpdate,
      hysteresisState: startState,
    });
    expect(eval1.evaluation.rawStatus).toBe('AT_RISK');
    expect(eval1.evaluation.status).toBe('SAFE');

    // Second confirming reading transitions to AT_RISK
    const eval2 = evaluateJourneyRisk({
      journey,
      station: bza,
      nowUtc: addMinutesUtc(nowUtc, 1),
      update: { ...atRiskUpdate, updateTimestampUtc: nowUtc },
      hysteresisState: eval1.nextHysteresisState,
    });
    expect(eval2.evaluation.status).toBe('AT_RISK');
    expect(eval2.transitionOccurred).toBe(true);

    // Recovery update: healthy buffer (delay 5m)
    const safeUpdate = baseUpdate({
      scheduledArrivalUtc: istTimeToUtc('2026-12-19', '18:00'),
      estimatedArrivalUtc: istTimeToUtc('2026-12-19', '18:05'),
      delayMinutes: 5,
      updateTimestampUtc: addMinutesUtc(nowUtc, 2),
    });

    const rec1 = evaluateJourneyRisk({
      journey,
      station: bza,
      nowUtc: addMinutesUtc(nowUtc, 2),
      update: safeUpdate,
      hysteresisState: eval2.nextHysteresisState,
    });
    expect(rec1.evaluation.rawStatus).toBe('SAFE');
    expect(rec1.evaluation.status).toBe('AT_RISK'); // waiting for 2nd consecutive check

    const rec2 = evaluateJourneyRisk({
      journey,
      station: bza,
      nowUtc: addMinutesUtc(nowUtc, 3),
      update: { ...safeUpdate, updateTimestampUtc: addMinutesUtc(nowUtc, 3) },
      hysteresisState: rec1.nextHysteresisState,
    });
    expect(rec2.evaluation.status).toBe('SAFE');
    expect(rec2.transitionOccurred).toBe(true);
  });

  it('applies walking pace factor and step-free extra minutes', () => {
    const nowUtc = istTimeToUtc('2026-12-19', '17:35');
    const baseJourney = buildDemoJourney(nowUtc);
    const relaxedJourney = {
      ...baseJourney,
      preferences: { ...baseJourney.preferences, pace: 'relaxed' as const, needsStepFree: true },
    };
    const update = baseUpdate({
      scheduledArrivalUtc: baseJourney.trainA.scheduledArrivalUtc,
      estimatedArrivalUtc: addMinutesUtc(baseJourney.trainA.scheduledArrivalUtc, 10),
      delayMinutes: 10,
      updateTimestampUtc: addMinutesUtc(nowUtc, -1),
    });

    const normalRes = evaluateJourneyRisk({ journey: baseJourney, station: bza, nowUtc, update });
    const relaxedRes = evaluateJourneyRisk({ journey: relaxedJourney, station: bza, nowUtc, update });

    expect(relaxedRes.evaluation.transfer.minMinutes).toBeGreaterThan(
      normalRes.evaluation.transfer.minMinutes,
    );
    expect(relaxedRes.evaluation.transfer.maxMinutes).toBe(14 * 1.25 + 6); // 23.5
  });
});
