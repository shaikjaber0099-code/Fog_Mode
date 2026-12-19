import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addMinutesUtc,
  createInitialSimulationState,
  buildSimulatedUpdate,
  evaluateJourneyRisk,
  istTimeToUtc,
  SEED_STATIONS,
  SEED_TRAINS,
} from '../packages/shared/dist/index.js';
import {
  createSimulatedRailDataSource,
  mergeNetwork,
} from '../apps/web/src/data/registry.js';
import {
  getPlatformDisclosure,
  getPlatformWalkMinutes,
} from '../apps/web/src/data/platforms.extra.js';
import { generateExtraTrains } from '../apps/web/src/data/trains.extra.js';

function makeDataSource(seed = 20261219) {
  return createSimulatedRailDataSource(
    { stations: SEED_STATIONS, trains: SEED_TRAINS },
    { seed },
  );
}

test('collision rule: existing stations and hero trains ALWAYS win', () => {
  const existing = {
    stations: [
      { code: 'SC', name: 'Existing SC', lat: 17.4344, lng: 78.5013, platforms: 10 },
      { code: 'HYB', name: 'Existing HYB', lat: 17.3917, lng: 78.4673, platforms: 6 },
      { code: 'BZA', name: 'Existing BZA', lat: 16.5193, lng: 80.6198, platforms: 10 },
      { code: 'MAS', name: 'Existing MAS', lat: 13.0827, lng: 80.2707, platforms: 12 },
    ],
    trains: [
      { trainNo: '12728', trainName: 'Existing Godavari', fromCode: 'SC', toCode: 'BZA', departureIst: '12:20', arrivalIst: '18:00' },
      { trainNo: '12622', trainName: 'Existing TN Exp', fromCode: 'BZA', toCode: 'MAS', departureIst: '18:45', arrivalIst: '01:05' },
    ],
  };

  const warnings = [];
  const origWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const merged = mergeNetwork(existing, {
      stations: [{ code: 'BZA', name: 'DUPLICATE BZA', lat: 16.5, lng: 80.6, platforms: 99 }],
      trains: [{ number: '12728', name: 'DUPLICATE 12728', fromCode: 'SC', toCode: 'BZA', stops: [] }],
    });
    assert.equal(merged.stationByCode.get('BZA').name, 'Existing BZA');
    assert.equal(merged.trainByNumber.get('12728').name, 'Existing Godavari');
    assert.ok(merged.skippedCollisions.stations.includes('BZA'));
    assert.ok(merged.skippedCollisions.trains.includes('12728'));
    assert.ok(warnings.some((w) => w.includes('BZA')));
    assert.ok(warnings.some((w) => w.includes('12728')));
  } finally {
    console.warn = origWarn;
  }
});

test('seeded PRNG generates deterministic 50+ trains', () => {
  const a = generateExtraTrains(12345);
  const b = generateExtraTrains(12345);
  assert.ok(a.length >= 50);
  assert.equal(a.length, b.length);
  assert.equal(a[0].stops[1].baseDelayMin, b[0].stops[1].baseDelayMin);
  assert.ok(a.every((t) => t.source === 'simulated'));
});

test('hub density: NDLS, CNB, JHS, NGP, BZA each have 15+ movements/day', () => {
  const ds = makeDataSource();
  for (const hub of ['NDLS', 'CNB', 'JHS', 'NGP', 'BZA']) {
    const sched = ds.getPlatformSchedule(hub, { nowMin: 17 * 60 });
    assert.ok(sched, `Missing schedule for ${hub}`);
    assert.ok(
      sched.allBlocks.length >= 15,
      `${hub} expected >=15 movements, got ${sched.allBlocks.length}`,
    );
  }
});

test('routing: Dijkstra finds shortest paths and interchanges across India', () => {
  const ds = makeDataSource();

  const hydDel = ds.getRoutes('SC', 'NDLS');
  assert.ok(hydDel.shortestPath);
  assert.equal(hydDel.shortestPath.path[0], 'SC');
  assert.equal(hydDel.shortestPath.path[hydDel.shortestPath.path.length - 1], 'NDLS');
  assert.ok(hydDel.shortestPath.path.includes('NGP'));

  const masDel = ds.getRoutes('MAS', 'NDLS');
  assert.ok(masDel.shortestPath);
  assert.ok(masDel.shortestPath.path.includes('BZA'));
  assert.ok(masDel.direct.length > 0 || masDel.oneChange.length > 0);

  const delAsr = ds.getRoutes('NDLS', 'ASR');
  assert.ok(delAsr.shortestPath);
  assert.deepEqual(delAsr.shortestPath.path, ['NDLS', 'UMB', 'LDH', 'ASR']);
});

test('platform disclosure rule: unknown until 20m before arrival, then announced', () => {
  const unknown = getPlatformDisclosure('4', 18 * 60, 17 * 60 + 20); // 40m away
  assert.equal(unknown.status, 'unknown');
  assert.equal(unknown.platform, null);
  assert.equal(unknown.uncertaintyMinutes, 8);

  const announced = getPlatformDisclosure('4', 18 * 60, 17 * 60 + 45); // 15m away
  assert.equal(announced.status, 'announced');
  assert.equal(announced.platform, '4');
  assert.equal(announced.uncertaintyMinutes, 0);
});

test('platform conflicts, fog slowdown, outer hold & cancellation events', () => {
  const ds = makeDataSource();
  const baseSched = ds.getPlatformSchedule('NDLS', { nowMin: 17 * 60 });
  const fogSched = ds.getPlatformSchedule('NDLS', {
    nowMin: 17 * 60,
    denseNorthernFog: true,
    heavyFogExtraMin: 20,
    busyStationConflict: true,
    outerSignalHold: true,
  });

  const baseAvgDelay =
    baseSched.allBlocks.reduce((acc, b) => acc + b.delayMin, 0) / baseSched.allBlocks.length;
  const fogAvgDelay =
    fogSched.allBlocks.reduce((acc, b) => acc + b.delayMin, 0) / fogSched.allBlocks.length;

  assert.ok(fogAvgDelay > baseAvgDelay + 20, 'Northern fog should increase NDLS delays sharply');
  assert.ok(fogSched.events.some((e) => e.type === 'fog_slowdown'));
  assert.ok(fogSched.conflicts.length >= 1 || fogSched.events.length >= 1);

  const cxlSched = ds.getPlatformSchedule('BZA', {
    nowMin: 17 * 60,
    cancelTrainB: true,
    heroTrainBNo: '12622',
  });
  assert.ok(cxlSched.allBlocks.some((b) => b.trainNo === '12622' && b.cancelled));
  assert.ok(cxlSched.events.some((e) => e.type === 'cancelled' && e.trainNo === '12622'));
});

test('walking matrix returns realistic platform transfer times', () => {
  const ds = makeDataSource();
  const ndls = ds.getStation('NDLS');
  const near = getPlatformWalkMinutes(ndls, '1', '2');
  const far = getPlatformWalkMinutes(ndls, '1', '10');
  assert.ok(near >= 3 && near <= 6, `expected 1->2 walk 3-6m, got ${near}`);
  assert.ok(far >= 12 && far <= 22, `expected 1->10 walk 12-22m, got ${far}`);
});

test('spare-minutes evaluation for 3 non-hero trips (HYD->DEL via NGP, MAS->DEL via BZA, DEL->ASR)', () => {
  const ds = makeDataSource();
  const date = '2026-12-19';
  const trips = [
    { id: 't-hyd-del', from: 'SC', mid: 'NGP', to: 'NDLS', aNo: '12723', bNo: '12270', depA: '06:25', arrA: '15:10', depB: '16:05', arrB: '04:00' },
    { id: 't-mas-del', from: 'MAS', mid: 'BZA', to: 'NDLS', aNo: '12615', bNo: '12437', depA: '18:50', arrA: '01:05', depB: '01:55', arrB: '20:15' },
    { id: 't-del-asr', from: 'NDLS', mid: 'UMB', to: 'ASR', aNo: '12029', bNo: '12497', depA: '07:20', arrA: '09:30', depB: '10:20', arrB: '14:10' },
  ];

  for (const t of trips) {
    const midSt = ds.getStation(t.mid);
    assert.ok(midSt);
    const arrUtc = istTimeToUtc(date, t.arrA, 0);
    const depBUtc = istTimeToUtc(date, t.depB, 0);
    const journey = {
      id: t.id,
      userId: 'test',
      trainA: { trainNo: t.aNo, trainName: 'Sim A', fromCode: t.from, toCode: t.mid, scheduledDepartureUtc: istTimeToUtc(date, t.depA, 0), scheduledArrivalUtc: arrUtc, platform: '1' },
      trainB: { trainNo: t.bNo, trainName: 'Sim B', fromCode: t.mid, toCode: t.to, scheduledDepartureUtc: depBUtc, scheduledArrivalUtc: istTimeToUtc(date, t.arrB, 1), platform: '4' },
      interchangeCode: t.mid,
      preferences: { pace: 'normal', needsStepFree: false, alertChannel: 'in_app_only' },
      status: 'SAFE',
      active: true,
      simulated: true,
      suppressedAlertCount: 0,
      createdAtUtc: arrUtc,
      updatedAtUtc: arrUtc,
    };
    const nowUtc = addMinutesUtc(arrUtc, -45);
    const sim = createInitialSimulationState(journey.id, nowUtc, 'creeping_delay', 1);
    const upd = buildSimulatedUpdate(journey, sim, nowUtc);
    const stForEngine = {
      code: midSt.code,
      name: midSt.name,
      state: midSt.state,
      coords: { lat: midSt.lat, lng: midSt.lng },
      platforms: midSt.platforms,
      transfer: {
        baseWalkMinutes: 12,
        platformKnownExtraMinutes: 2,
        platformUnknownExtraMinutes: 8,
        stepFreeExtraMinutes: 5,
        safetyMarginMinutes: 5,
        label: 'estimated',
        walkingRadiusMeters: 500,
        platformNotes: 'Simulated',
      },
    };
    const { evaluation } = evaluateJourneyRisk({ journey, station: stForEngine, update: upd, nowUtc });
    assert.equal(typeof evaluation.nominalBufferMinutes, 'number');
    assert.ok(['SAFE', 'AT_RISK', 'CRITICAL', 'INSUFFICIENT_DATA'].includes(evaluation.status));
    assert.equal(evaluation.simulated, true);
  }
});
