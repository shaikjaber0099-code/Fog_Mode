import { describe, expect, it } from 'vitest';
import {
  addMinutesUtc,
  buildAlertFingerprint,
  buildDemoJourney,
  decideAlert,
  evaluateJourneyRisk,
  rankAlternatives,
  STATION_BY_CODE,
  type RiskEvaluation,
} from '../index.js';

const bza = STATION_BY_CODE['BZA'];

function evalAt(delay: number, nowUtc: string, overrides?: { status?: RiskEvaluation['status']; trainBDepOffset?: number }) {
  const journey = buildDemoJourney(nowUtc);
  if (overrides?.trainBDepOffset !== undefined) {
    journey.trainB.scheduledDepartureUtc = addMinutesUtc(nowUtc, overrides.trainBDepOffset);
  }
  const res = evaluateJourneyRisk({
    journey,
    station: bza,
    nowUtc,
    update: {
      trainNo: journey.trainA.trainNo,
      serviceDate: '2026-12-19',
      scheduledArrivalUtc: journey.trainA.scheduledArrivalUtc,
      estimatedArrivalUtc: addMinutesUtc(journey.trainA.scheduledArrivalUtc, delay),
      delayMinutes: delay,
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
  if (overrides?.status) {
    res.evaluation.status = overrides.status;
  }
  return { journey, evaluation: res.evaluation };
}

describe('alertEngine', () => {
  it('builds deterministic 5-minute bucket fingerprints', () => {
    expect(buildAlertFingerprint('j1', 'AT_RISK', -19)).toBe('j1|AT_RISK|-4');
    expect(buildAlertFingerprint('j1', 'AT_RISK', -16)).toBe('j1|AT_RISK|-4');
    expect(buildAlertFingerprint('j1', 'CRITICAL', -6)).toBe('j1|CRITICAL|-2');
  });

  it('sends warning on SAFE -> AT_RISK and urgent (bypassing cooldown) on AT_RISK -> CRITICAL', () => {
    const nowUtc = '2026-12-19T12:00:00.000Z';
    const { journey, evaluation: safeEval } = evalAt(4, nowUtc, { status: 'SAFE' });
    const { evaluation: riskEval } = evalAt(32, addMinutesUtc(nowUtc, 1), { status: 'AT_RISK' });
    const topAlt = rankAlternatives({ journey, evaluation: riskEval })[0] ?? null;

    const d1 = decideAlert({
      journey,
      previousEvaluation: safeEval,
      currentEvaluation: riskEval,
      topAlternative: topAlt,
      recentAlerts: [],
      nowUtc: addMinutesUtc(nowUtc, 1),
    });

    expect(d1.action).toBe('send');
    expect(d1.alert?.urgency).toBe('warning');
    expect(d1.alert?.trigger).toBe('transition_at_risk');
    expect(d1.alert?.title).toContain('[SIMULATED]');

    // 1 minute later -> CRITICAL bypasses cooldown!
    const { evaluation: critEval } = evalAt(48, addMinutesUtc(nowUtc, 2), { status: 'CRITICAL' });
    const d2 = decideAlert({
      journey,
      previousEvaluation: riskEval,
      currentEvaluation: critEval,
      topAlternative: topAlt,
      recentAlerts: d1.alert ? [d1.alert] : [],
      nowUtc: addMinutesUtc(nowUtc, 2),
    });

    expect(d2.action).toBe('send');
    expect(d2.alert?.urgency).toBe('urgent');
    expect(d2.alert?.trigger).toBe('transition_critical');
  });

  it('suppresses minor updates and triggers recovery notice on return to SAFE', () => {
    const nowUtc = '2026-12-19T12:00:00.000Z';
    const { journey, evaluation: safe1 } = evalAt(4, nowUtc, { status: 'SAFE' });
    const { evaluation: safe2 } = evalAt(6, addMinutesUtc(nowUtc, 1), { status: 'SAFE' });

    const suppressed = decideAlert({
      journey,
      previousEvaluation: safe1,
      currentEvaluation: safe2,
      topAlternative: null,
      recentAlerts: [],
      nowUtc: addMinutesUtc(nowUtc, 1),
    });
    expect(suppressed.action).toBe('suppress');

    const { evaluation: riskPrev } = evalAt(30, addMinutesUtc(nowUtc, 2), { status: 'AT_RISK' });
    const { evaluation: safeBack } = evalAt(5, addMinutesUtc(nowUtc, 5), { status: 'SAFE' });
    const recovery = decideAlert({
      journey,
      previousEvaluation: riskPrev,
      currentEvaluation: safeBack,
      topAlternative: null,
      recentAlerts: [],
      nowUtc: addMinutesUtc(nowUtc, 5),
    });
    expect(recovery.action).toBe('send');
    expect(recovery.alert?.trigger).toBe('recovery_safe');
    expect(recovery.alert?.urgency).toBe('info');
  });

  it('converts urgent alerts into action cards when Train B departs within 20 minutes', () => {
    const nowUtc = '2026-12-19T12:00:00.000Z';
    const { journey, evaluation: prev } = evalAt(20, nowUtc, { status: 'AT_RISK', trainBDepOffset: 16 });
    const { evaluation: curr } = evalAt(45, addMinutesUtc(nowUtc, 1), { status: 'CRITICAL', trainBDepOffset: 15 });

    const decision = decideAlert({
      journey,
      previousEvaluation: prev,
      currentEvaluation: curr,
      topAlternative: null,
      recentAlerts: [],
      nowUtc: addMinutesUtc(nowUtc, 1),
    });

    expect(decision.action).toBe('send');
    expect(decision.alert?.isActionCard).toBe(true);
    expect(decision.alert?.actionInstruction).toContain('Platform 4');
  });
});
