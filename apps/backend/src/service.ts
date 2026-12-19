import { randomUUID } from 'node:crypto';
import {
  addMinutesUtc,
  buildDemoJourney,
  createInitialSimulationState,
  decideAlert,
  DEMO_JOURNEY_ID,
  evaluateJourneyRisk,
  getIstDateString,
  ingestTrainUpdate,
  istTimeToUtc,
  rankAlternatives,
  SEED_TRAINS,
  SimulationProvider,
  type AlternativeTrain,
  type CreateJourneySchema,
  type Journey,
  type JourneyAlertsPayload,
  type JourneyHistoryPayload,
  type JourneyStatusPayload,
  type PatchJourneySchema,
  type RiskEvaluation,
  type ScheduledTrainOption,
  type SimInjectRequestSchema,
  type SimScenarioRequestSchema,
  type Station,
} from '@fog-mode/shared';
import type { z } from 'zod';
import { MemoryStore } from './memoryStore.js';
import type { AlertNotifier } from './notifier.js';
import type { FogModeStore } from './store.js';

export class FogModeService {
  readonly store: FogModeStore;
  readonly notifier: AlertNotifier;
  readonly provider: SimulationProvider;

  constructor(store: FogModeStore, notifier: AlertNotifier, provider = new SimulationProvider()) {
    this.store = store;
    this.notifier = notifier;
    this.provider = provider;
  }

  /**
   * Seeds the hero demo journey (Secunderabad -> Vijayawada -> Chennai Central)
   * if not already present, plus two initial healthy evaluations so charts and
   * timelines are populated immediately on first paint.
   */
  async ensureDemoSeeded(nowUtc = new Date().toISOString()): Promise<Journey> {
    const existing = await this.store.getJourney(DEMO_JOURNEY_ID);
    if (existing) return existing;

    const demo = buildDemoJourney(nowUtc);
    await this.store.putJourney(demo);

    const sim = createInitialSimulationState(demo.id, nowUtc, 'creeping_delay', 5);
    sim.elapsedSimMinutes = 0;
    await this.store.putSimulationState(sim);

    // Run 3 warm-up evaluations at -6m, -3m, and now so buffer chart has context
    for (const offset of [-6, -3, 0]) {
      const tickNow = addMinutesUtc(nowUtc, offset);
      const tickSim = { ...sim, elapsedSimMinutes: Math.max(0, 1 + offset / 3), tickCount: offset + 6 };
      await this.evaluateJourneyOnce(demo.id, tickNow, tickSim, true);
    }

    return (await this.store.getJourney(demo.id))!;
  }

  async getStations(): Promise<Station[]> {
    return this.store.getStations();
  }

  async searchTrains(from: string, to: string, date: string): Promise<{
    trains: Array<ScheduledTrainOption & { scheduledDepartureUtc: string; scheduledArrivalUtc: string; simulated: boolean }>;
    simulated: boolean;
  }> {
    const f = from.toUpperCase();
    const t = to.toUpperCase();
    const matches = SEED_TRAINS.filter((x) => (!f || x.fromCode === f) && (!t || x.toCode === t));
    const istDate = date || getIstDateString(new Date().toISOString());

    return {
      simulated: true,
      trains: matches.map((m) => ({
        ...m,
        scheduledDepartureUtc: istTimeToUtc(istDate, m.departureIst, 0),
        scheduledArrivalUtc: istTimeToUtc(istDate, m.arrivalIst, m.dayOffset ?? 0),
        simulated: true,
      })),
    };
  }

  async listJourneys(): Promise<Journey[]> {
    const journeys = await this.store.listJourneys();
    return journeys.sort((a, b) => Date.parse(b.updatedAtUtc) - Date.parse(a.updatedAtUtc));
  }

  async getJourney(id: string): Promise<Journey | null> {
    return this.store.getJourney(id);
  }

  async createJourney(
    input: z.infer<typeof CreateJourneySchema>,
    nowUtc = new Date().toISOString(),
  ): Promise<Journey> {
    const id = `journey-${randomUUID().slice(0, 8)}`;
    const journey: Journey = {
      id,
      userId: 'demo-user',
      trainA: { ...input.trainA, platform: input.trainA.platform ?? '1' },
      trainB: { ...input.trainB, platform: input.trainB.platform ?? '4' },
      interchangeCode: input.interchangeCode,
      preferences: {
        pace: input.preferences.pace,
        needsStepFree: input.preferences.needsStepFree,
        alertChannel: input.preferences.alertChannel,
        email: input.preferences.email || undefined,
      },
      status: 'SAFE',
      active: true,
      simulated: true,
      suppressedAlertCount: 0,
      createdAtUtc: nowUtc,
      updatedAtUtc: nowUtc,
    };

    await this.store.putJourney(journey);
    const sim = createInitialSimulationState(journey.id, nowUtc, 'creeping_delay', 5);
    await this.store.putSimulationState(sim);
    await this.evaluateJourneyOnce(journey.id, nowUtc, sim, true);
    return (await this.store.getJourney(journey.id))!;
  }

  async patchJourney(
    id: string,
    patch: z.infer<typeof PatchJourneySchema>,
    nowUtc = new Date().toISOString(),
  ): Promise<Journey | null> {
    const existing = await this.store.getJourney(id);
    if (!existing) return null;

    const updated: Journey = {
      ...existing,
      active: patch.active ?? existing.active,
      preferences: patch.preferences
        ? {
            ...existing.preferences,
            ...patch.preferences,
            email:
              patch.preferences.email === ''
                ? undefined
                : (patch.preferences.email ?? existing.preferences.email),
          }
        : existing.preferences,
      trainA: patch.trainA ? { ...existing.trainA, ...patch.trainA } : existing.trainA,
      trainB: patch.trainB ? { ...existing.trainB, ...patch.trainB } : existing.trainB,
      updatedAtUtc: nowUtc,
    };

    await this.store.putJourney(updated);
    const sim = await this.store.getSimulationState(id);
    await this.evaluateJourneyOnce(id, nowUtc, sim ?? undefined, false);
    return (await this.store.getJourney(id))!;
  }

  async deleteJourney(id: string): Promise<boolean> {
    return this.store.deleteJourney(id);
  }

  async getJourneyStatus(id: string, nowUtc = new Date().toISOString()): Promise<JourneyStatusPayload | null> {
    const journey = await this.store.getJourney(id);
    if (!journey) return null;

    const evals = await this.store.getRiskEvaluations(id, 1);
    let evaluation: RiskEvaluation | null = evals[evals.length - 1] ?? null;
    if (!evaluation) {
      evaluation = await this.evaluateJourneyOnce(id, nowUtc);
    }
    if (!evaluation) return null;

    const simulation = await this.store.getSimulationState(id);
    const providerHealth =
      (await this.store.getLatestProviderHealth(this.provider.providerId)) ??
      this.provider.getHealth(nowUtc);

    return {
      journey,
      evaluation,
      simulation,
      providerHealth,
      serverTimeUtc: nowUtc,
      simulated: journey.simulated || evaluation.simulated,
    };
  }

  async getJourneyHistory(id: string): Promise<JourneyHistoryPayload | null> {
    const journey = await this.store.getJourney(id);
    if (!journey) return null;
    const evaluations = await this.store.getRiskEvaluations(id, 60);
    const transitions = await this.store.getRiskTransitions(id, 30);
    return {
      journeyId: id,
      evaluations,
      transitions,
      simulated: journey.simulated,
    };
  }

  async getJourneyAlternatives(id: string): Promise<{
    journeyId: string;
    alternatives: AlternativeTrain[];
    simulated: boolean;
    disclaimer: string;
  } | null> {
    const status = await this.getJourneyStatus(id);
    if (!status) return null;

    const alternatives = rankAlternatives({
      journey: status.journey,
      evaluation: status.evaluation,
      freshnessMinutes: Math.max(0, Math.round(status.evaluation.updateAgeMinutes ?? 1)),
    });

    return {
      journeyId: id,
      alternatives,
      simulated: true,
      disclaimer:
        'SIMULATED timetable. Seat availability is not verified and Fog Mode does not sell tickets.',
    };
  }

  async getJourneyAlerts(id: string): Promise<JourneyAlertsPayload | null> {
    const journey = await this.store.getJourney(id);
    if (!journey) return null;
    const alerts = await this.store.getAlerts(id, 50);
    const deliveries = await this.store.getDeliveryRecords(id);
    return {
      journeyId: id,
      alerts,
      deliveries,
      suppressedCount: journey.suppressedAlertCount,
      simulated: journey.simulated,
    };
  }

  async markAlertRead(alertId: string) {
    return this.store.markAlertRead(alertId);
  }

  /**
   * Core Monitor evaluation pipeline (invoked by EventBridge Monitor Lambda
   * every 1 minute AND by the local mock scheduler / demo controls).
   */
  async evaluateJourneyOnce(
    journeyId: string,
    nowUtc = new Date().toISOString(),
    overrideSim?: typeof createInitialSimulationState extends (...args: never[]) => infer R ? R : never,
    silentAlertMode = false,
  ): Promise<RiskEvaluation | null> {
    const journey = await this.store.getJourney(journeyId);
    if (!journey) return null;

    const station =
      (await this.store.getStation(journey.interchangeCode)) ??
      (await this.store.getStation('BZA'))!;

    const sim =
      overrideSim ??
      (await this.store.getSimulationState(journeyId)) ??
      createInitialSimulationState(journeyId, nowUtc, 'creeping_delay', 5);

    const serviceDate = getIstDateString(journey.trainA.scheduledArrivalUtc);
    const rawUpdate = await this.provider.getTrainStatus(journey.trainA.trainNo, serviceDate, {
      journey,
      nowUtc,
      simState: sim,
    });

    const recentUpdates = await this.store.getRecentTrainUpdates(
      journey.trainA.trainNo,
      serviceDate,
      15,
    );
    const isExplicitFaultSimulation =
      sim.staleFeedInjected ||
      sim.scenario === 'stale_feed' ||
      sim.providerOutageInjected ||
      sim.scenario === 'provider_outage';
    const ingestion = isExplicitFaultSimulation
      ? { accepted: true, update: rawUpdate, duplicateIgnored: false, conflictRecorded: false }
      : ingestTrainUpdate(rawUpdate, recentUpdates);

    if (ingestion.duplicateIgnored) {
      sim.duplicatesIgnored += 1;
      sim.statusNote = ingestion.reason ?? 'Duplicate update ignored.';
      await this.store.putSimulationState(sim);
    }
    if (ingestion.conflictRecorded) {
      sim.conflictsRecorded += 1;
      sim.statusNote = ingestion.reason ?? 'Conflicting update resolved.';
      await this.store.putSimulationState(sim);
    }

    const effectiveUpdate = ingestion.update ?? rawUpdate;
    if (ingestion.accepted) {
      await this.store.putTrainUpdate(effectiveUpdate);
    }

    const previousEvals = await this.store.getRiskEvaluations(journeyId, 5);
    const previousEvaluation = previousEvals[previousEvals.length - 1] ?? null;
    const previousDelayHistory = previousEvals
      .map((e) => e.delayMinutes)
      .filter((d): d is number => d !== null);

    const hysteresisState = await this.store.getHysteresisState(journeyId);

    const riskResult = evaluateJourneyRisk({
      journey,
      station,
      update: effectiveUpdate,
      nowUtc,
      previousDelayHistory,
      hysteresisState,
      evaluationId: `eval-${randomUUID().slice(0, 8)}`,
    });

    const evaluation = riskResult.evaluation;
    await this.store.putRiskEvaluation(evaluation);
    await this.store.putHysteresisState(journeyId, riskResult.nextHysteresisState);

    const health = this.provider.getHealth(nowUtc);
    await this.store.putProviderHealth(health);

    if (riskResult.transitionOccurred) {
      await this.store.putRiskTransition({
        id: `trans-${randomUUID().slice(0, 8)}`,
        journeyId,
        timestampUtc: nowUtc,
        fromStatus: riskResult.fromStatus,
        toStatus: riskResult.toStatus,
        reason: evaluation.hysteresisNote ?? evaluation.technicalReason,
        conservativeBufferMinutes: evaluation.conservativeBufferMinutes,
        bestBufferMinutes: evaluation.bestBufferMinutes,
        confidence: evaluation.confidence,
        simulated: evaluation.simulated,
      });
    }

    // Update journey current status
    let suppressedIncrement = 0;

    if (!silentAlertMode) {
      const alternatives = rankAlternatives({ journey, evaluation });
      const topAlt = alternatives[0] ?? null;
      const recentAlerts = await this.store.getAlerts(journeyId, 30);

      const decision = decideAlert({
        journey,
        previousEvaluation,
        currentEvaluation: evaluation,
        topAlternative: topAlt,
        recentAlerts,
        nowUtc,
        alertId: `alert-${randomUUID().slice(0, 8)}`,
      });

      if (decision.action === 'send' && decision.alert) {
        const stored = await this.store.putAlertIfNew(decision.alert);
        if (stored) {
          const emailTarget =
            journey.preferences.alertChannel === 'email_and_app'
              ? journey.preferences.email
              : undefined;
          const deliveryRecords = await this.notifier.deliver(decision.alert, emailTarget, nowUtc);
          for (const rec of deliveryRecords) {
            await this.store.putDeliveryRecord(rec);
          }
          // Update delivery status reflected on alert (in-memory store returns refs / dynamo keeps record)
          const emailFailed = deliveryRecords.some((d) => d.channel === 'email' && d.status === 'failed');
          decision.alert.deliveryStatus = decision.alert.inAppOnly
            ? 'in_app_only'
            : emailFailed
              ? 'failed'
              : 'delivered';
        } else {
          // Deduped by conditional write -> treat as suppressed
          suppressedIncrement = 1;
        }
      } else {
        suppressedIncrement = 1;
      }
    }

    const updatedJourney: Journey = {
      ...journey,
      status: evaluation.status,
      suppressedAlertCount: journey.suppressedAlertCount + suppressedIncrement,
      updatedAtUtc: nowUtc,
    };
    await this.store.putJourney(updatedJourney);

    return evaluation;
  }

  /**
   * Advances simulation clock for all active journeys (used by local dev server loop).
   */
  async tickActiveSimulations(realElapsedSeconds: number, nowUtc = new Date().toISOString()): Promise<void> {
    const active = await this.store.listActiveJourneys();
    for (const journey of active) {
      const sim = await this.store.getSimulationState(journey.id);
      if (!sim || !sim.active) continue;
      const simDeltaMinutes = (realElapsedSeconds * sim.speed) / 60;
      sim.elapsedSimMinutes = Math.round((sim.elapsedSimMinutes + simDeltaMinutes) * 100) / 100;
      sim.tickCount += 1;
      sim.lastTickUtc = nowUtc;
      await this.store.putSimulationState(sim);
      await this.evaluateJourneyOnce(journey.id, nowUtc, sim, false);
    }
  }

  async setScenario(
    input: z.infer<typeof SimScenarioRequestSchema>,
    nowUtc = new Date().toISOString(),
  ): Promise<JourneyStatusPayload | null> {
    const journey = await this.store.getJourney(input.journeyId);
    if (!journey) return null;

    if (this.store instanceof MemoryStore && (input.resetElapsed ?? true)) {
      this.store.clearDedupForJourney(journey.id);
    }

    const existing = await this.store.getSimulationState(journey.id);
    const sim = createInitialSimulationState(
      journey.id,
      nowUtc,
      input.scenario,
      input.speed ?? existing?.speed ?? 5,
    );
    sim.tickCount = (existing?.tickCount ?? 0) + 1;
    await this.store.putSimulationState(sim);

    // Run 2 quick evaluations on explicit scenario switch so hysteresis responds crisply for demos
    // except for delay_recovery where we want users to observe hysteresis step-by-step.
    await this.evaluateJourneyOnce(journey.id, nowUtc, sim, false);
    if (input.scenario === 'stale_feed' || input.scenario === 'provider_outage' || input.scenario === 'major_delay') {
      await this.evaluateJourneyOnce(journey.id, addMinutesUtc(nowUtc, 0.1), { ...sim, tickCount: sim.tickCount + 1 }, false);
    }

    return this.getJourneyStatus(journey.id, nowUtc);
  }

  async injectSimulation(
    input: z.infer<typeof SimInjectRequestSchema>,
    nowUtc = new Date().toISOString(),
  ): Promise<JourneyStatusPayload | null> {
    const journey = await this.store.getJourney(input.journeyId);
    if (!journey) return null;

    const sim =
      (await this.store.getSimulationState(journey.id)) ??
      createInitialSimulationState(journey.id, nowUtc, 'creeping_delay', 5);

    if (input.manualDelayMinutes !== undefined) sim.manualDelayOverride = input.manualDelayMinutes;
    if (input.staleFeed !== undefined) sim.staleFeedInjected = input.staleFeed;
    if (input.missingPlatform !== undefined) sim.missingPlatformInjected = input.missingPlatform;
    if (input.platformChanged !== undefined) sim.platformChangedInjected = input.platformChanged;
    if (input.providerOutage !== undefined) sim.providerOutageInjected = input.providerOutage;
    if (input.conflict !== undefined) sim.conflictInjected = input.conflict;
    if (input.speed !== undefined) sim.speed = input.speed;
    if (input.advanceMinutes !== undefined && input.advanceMinutes > 0) {
      sim.elapsedSimMinutes += input.advanceMinutes;
    }

    sim.tickCount += 1;
    sim.lastTickUtc = nowUtc;
    sim.statusNote = 'Manual SIMULATED injection applied.';
    await this.store.putSimulationState(sim);

    // Run evaluation (2 passes when delay slider explicitly jumps to show immediate response)
    await this.evaluateJourneyOnce(journey.id, nowUtc, sim, false);
    if (input.advanceMinutes && input.advanceMinutes >= 2) {
      sim.tickCount += 1;
      await this.store.putSimulationState(sim);
      await this.evaluateJourneyOnce(journey.id, addMinutesUtc(nowUtc, 0.1), sim, false);
    }

    return this.getJourneyStatus(journey.id, nowUtc);
  }

  async runMonitorSweep(nowUtc = new Date().toISOString()): Promise<{ evaluated: number; journeyIds: string[] }> {
    const active = await this.store.listActiveJourneys();
    const ids: string[] = [];
    for (const j of active) {
      await this.evaluateJourneyOnce(j.id, nowUtc);
      ids.push(j.id);
    }
    return { evaluated: ids.length, journeyIds: ids };
  }
}
