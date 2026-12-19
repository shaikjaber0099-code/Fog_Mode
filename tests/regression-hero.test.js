import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addMinutesUtc,
  buildSimulatedUpdate,
  createInitialSimulationState,
  decideAlert,
  evaluateJourneyRisk,
  formatIstTime,
  istTimeToUtc,
  rankAlternatives,
  SEED_STATIONS,
} from '../packages/shared/dist/index.js';

const DATE = '2026-12-19';
const HERO_JOURNEY = {
  id: 'journey-demo-sc-bza-mas',
  userId: 'demo-user',
  trainA: {
    trainNo: '12728',
    trainName: 'Godavari Express',
    fromCode: 'SC',
    toCode: 'BZA',
    scheduledDepartureUtc: istTimeToUtc(DATE, '12:20', 0),
    scheduledArrivalUtc: istTimeToUtc(DATE, '18:00', 0),
    platform: '1',
  },
  trainB: {
    trainNo: '12622',
    trainName: 'Tamil Nadu Express',
    fromCode: 'BZA',
    toCode: 'MAS',
    scheduledDepartureUtc: istTimeToUtc(DATE, '18:45', 0),
    scheduledArrivalUtc: istTimeToUtc(DATE, '01:05', 1),
    platform: '4',
  },
  interchangeCode: 'BZA',
  preferences: {
    pace: 'normal',
    needsStepFree: false,
    alertChannel: 'email_and_app',
    email: 'passenger@example.com',
  },
  status: 'SAFE',
  active: true,
  simulated: true,
  suppressedAlertCount: 0,
  createdAtUtc: istTimeToUtc(DATE, '12:00', 0),
  updatedAtUtc: istTimeToUtc(DATE, '17:00', 0),
};

const BZA = SEED_STATIONS.find((s) => s.code === 'BZA');

function evalHero(sc, t, platformKnown, manualDelay = null) {
  const nowUtc = addMinutesUtc(HERO_JOURNEY.trainA.scheduledArrivalUtc, -60 + t);
  const sim = createInitialSimulationState(HERO_JOURNEY.id, nowUtc, sc, 1);
  sim.elapsedSimMinutes = t;
  sim.tickCount = t;
  sim.manualDelayOverride = manualDelay;
  sim.missingPlatformInjected = !platformKnown;
  const upd = buildSimulatedUpdate(HERO_JOURNEY, sim, nowUtc);
  if (platformKnown && upd.dataQuality !== 'OUTAGE') {
    upd.platform = '1';
    upd.trainBPlatform = '4';
    upd.missingFields = upd.missingFields.filter((f) => f !== 'platform');
  }
  const { evaluation: ev } = evaluateJourneyRisk({
    journey: HERO_JOURNEY,
    station: BZA,
    update: upd,
    nowUtc,
  });
  const alts = rankAlternatives({ journey: HERO_JOURNEY, evaluation: ev });
  return {
    sc,
    t,
    platformKnown,
    manualDelay,
    clock: formatIstTime(nowUtc),
    status: ev.status,
    delay: ev.delayMinutes,
    best: ev.bestBufferMinutes,
    nominal: ev.nominalBufferMinutes,
    conservative: ev.conservativeBufferMinutes,
    conf: ev.confidence,
    fog: ev.fogDensity,
    altCount: alts.length,
    topAlt: alts[0]?.trainNo ?? null,
    ev,
    alts,
    nowUtc,
  };
}

const EXPECTED_SNAPSHOTS = [
  { sc: 'creeping_delay', t: 0, platformKnown: false, manualDelay: null, clock: '17:00', status: 'SAFE', delay: 4, best: 31.4, nominal: 25, conservative: 17.4, conf: 84, fog: 0.16, altCount: 6, topAlt: '12839' },
  { sc: 'creeping_delay', t: 0, platformKnown: true, manualDelay: null, clock: '17:00', status: 'SAFE', delay: 4, best: 31.4, nominal: 28, conservative: 23.4, conf: 99, fog: 0.01, altCount: 6, topAlt: '12839' },
  { sc: 'creeping_delay', t: 6, platformKnown: false, manualDelay: null, clock: '17:06', status: 'AT_RISK', delay: 30, best: 8, nominal: -1, conservative: -12.5, conf: 84, fog: 0.16, altCount: 6, topAlt: '12839' },
  { sc: 'creeping_delay', t: 12, platformKnown: false, manualDelay: null, clock: '17:12', status: 'CRITICAL', delay: 47, best: -7.3, nominal: -18, conservative: -32, conf: 84, fog: 0.16, altCount: 6, topAlt: '12839' },
  { sc: 'creeping_delay', t: 0, platformKnown: false, manualDelay: 14, clock: '17:00', status: 'SAFE', delay: 14, best: 22.4, nominal: 15, conservative: 5.9, conf: 84, fog: 0.16, altCount: 6, topAlt: '12839' },
  { sc: 'delay_recovery', t: 0, platformKnown: false, manualDelay: null, clock: '17:00', status: 'AT_RISK', delay: 32, best: 6.2, nominal: -3, conservative: -14.8, conf: 84, fog: 0.16, altCount: 6, topAlt: '12839' },
  { sc: 'stale_feed', t: 2, platformKnown: false, manualDelay: null, clock: '17:02', status: 'INSUFFICIENT_DATA', delay: 24, best: 23.4, nominal: 5, conservative: -20.6, conf: 36, fog: 0.64, altCount: 6, topAlt: '12839' },
  { sc: 'on_time', t: 0, platformKnown: false, manualDelay: null, clock: '17:00', status: 'SAFE', delay: 2, best: 33.2, nominal: 27, conservative: 19.7, conf: 84, fog: 0.16, altCount: 6, topAlt: '12839' },
  { sc: 'on_time', t: 0, platformKnown: true, manualDelay: null, clock: '17:00', status: 'SAFE', delay: 2, best: 33.2, nominal: 30, conservative: 25.7, conf: 99, fog: 0.01, altCount: 6, topAlt: '12839' },
];

for (const exp of EXPECTED_SNAPSHOTS) {
  test(`hero regression: ${exp.sc} t=${exp.t} pfKnown=${exp.platformKnown} delayOverride=${exp.manualDelay}`, () => {
    const got = evalHero(exp.sc, exp.t, exp.platformKnown, exp.manualDelay);
    assert.equal(got.clock, exp.clock);
    assert.equal(got.status, exp.status);
    assert.equal(got.delay, exp.delay);
    assert.equal(got.best, exp.best);
    assert.equal(got.nominal, exp.nominal);
    assert.equal(got.conservative, exp.conservative);
    assert.equal(got.conf, exp.conf);
    assert.equal(got.fog, exp.fog);
    assert.equal(got.altCount, exp.altCount);
    assert.equal(got.topAlt, exp.topAlt);
  });
}

test('hero regression: SAFE -> CRITICAL transition emits SIMULATED alert', () => {
  const safe = evalHero('creeping_delay', 0, false);
  const crit = evalHero('creeping_delay', 12, false);
  const decision = decideAlert({
    journey: HERO_JOURNEY,
    previousEvaluation: safe.ev,
    currentEvaluation: crit.ev,
    topAlternative: crit.alts[0] ?? null,
    recentAlerts: [],
    nowUtc: crit.nowUtc,
    alertId: 'reg-alert-1',
  });
  assert.equal(decision.action, 'send');
  assert.ok(decision.alert?.title.includes('[SIMULATED]'));
});

test('hero regression: existing seed stations and hero trains remain intact', () => {
  assert.deepEqual(
    SEED_STATIONS.map((s) => s.code),
    ['SC', 'BZA', 'MAS', 'WL', 'KMT', 'NLR', 'GDR', 'VSKP'],
  );
  assert.equal(HERO_JOURNEY.trainA.trainNo, '12728');
  assert.equal(HERO_JOURNEY.trainB.trainNo, '12622');
});
