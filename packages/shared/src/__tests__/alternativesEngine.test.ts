import { describe, expect, it } from 'vitest';
import {
  addMinutesUtc,
  buildDemoJourney,
  evaluateJourneyRisk,
  ingestTrainUpdate,
  rankAlternatives,
  STATION_BY_CODE,
  buildSimulatedUpdate,
  createInitialSimulationState,
  istTimeToUtc,
} from '../index.js';

describe('alternativesEngine and simulation/ingestion', () => {
  it('ranks feasible alternative trains first and always labels availability not verified', () => {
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

    const { evaluation } = evaluateJourneyRisk({
      journey,
      station: STATION_BY_CODE['BZA'],
      nowUtc,
      update: {
        trainNo: '12728',
        serviceDate: '2026-12-19',
        scheduledArrivalUtc: journey.trainA.scheduledArrivalUtc,
        estimatedArrivalUtc: istTimeToUtc('2026-12-19', '18:45'),
        delayMinutes: 45,
        updateTimestampUtc: addMinutesUtc(nowUtc, -1),
        platform: '1',
        trainBPlatform: '4',
        dataQuality: 'GOOD',
        providerId: 'simulation-provider-v1',
        simulated: true,
        providerReliability: 0.96,
        missingFields: [],
      },
    });

    const alts = rankAlternatives({ journey, evaluation });
    expect(alts.length).toBeGreaterThanOrEqual(3);
    expect(alts[0].feasibility).toBe('Comfortable');
    expect(alts.every((a) => a.verificationLabel === 'Availability not verified')).toBe(true);
    expect(alts.every((a) => a.simulated === true)).toBe(true);
    expect(alts.some((a) => a.trainNo === '12622')).toBe(false); // excludes current Train B
  });

  it('ignores duplicate sequence IDs and records conflicting delay reports', () => {
    const nowUtc = '2026-12-19T12:00:00.000Z';
    const first = {
      trainNo: '12728',
      serviceDate: '2026-12-19',
      scheduledArrivalUtc: addMinutesUtc(nowUtc, 30),
      estimatedArrivalUtc: addMinutesUtc(nowUtc, 45),
      delayMinutes: 15,
      updateTimestampUtc: nowUtc,
      platform: '1',
      dataQuality: 'GOOD' as const,
      providerId: 'simulation-provider-v1',
      simulated: true,
      providerReliability: 0.96,
      missingFields: [],
      sequenceId: 'seq-100',
    };

    const dupResult = ingestTrainUpdate(first, [first]);
    expect(dupResult.accepted).toBe(false);
    expect(dupResult.duplicateIgnored).toBe(true);

    const conflictIncoming = {
      ...first,
      sequenceId: 'seq-101',
      updateTimestampUtc: addMinutesUtc(nowUtc, 1),
      estimatedArrivalUtc: addMinutesUtc(nowUtc, 65),
      delayMinutes: 35,
    };
    const conflictResult = ingestTrainUpdate(conflictIncoming, [first]);
    expect(conflictResult.accepted).toBe(true);
    expect(conflictResult.conflictRecorded).toBe(true);
    expect(conflictResult.update?.dataQuality).toBe('CONFLICT');
  });

  it('hero creeping_delay simulator progresses from SAFE to AT_RISK to CRITICAL', () => {
    const nowUtc = istTimeToUtc('2026-12-19', '17:35');
    const journey = buildDemoJourney(nowUtc);
    const sim = createInitialSimulationState(journey.id, nowUtc, 'creeping_delay', 20);

    const early = buildSimulatedUpdate(journey, { ...sim, elapsedSimMinutes: 0 }, nowUtc);
    const mid = buildSimulatedUpdate(journey, { ...sim, elapsedSimMinutes: 9 }, nowUtc);
    const late = buildSimulatedUpdate(journey, { ...sim, elapsedSimMinutes: 14 }, nowUtc);

    expect(early.delayMinutes).toBeLessThan(10);
    expect(mid.delayMinutes).toBeGreaterThanOrEqual(34);
    expect(mid.platform).toBeNull();
    expect(late.delayMinutes).toBeGreaterThanOrEqual(45);
    expect(late.simulated).toBe(true);
  });
});
