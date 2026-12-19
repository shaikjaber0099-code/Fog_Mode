import {
  SEED_STATIONS,
  type AlertRecord,
  type DeliveryRecord,
  type HysteresisState,
  type Journey,
  type NormalizedTrainUpdate,
  type ProviderHealth,
  type RiskEvaluation,
  type RiskTransition,
  type SimulationState,
  type Station,
} from '@fog-mode/shared';
import type { FogModeStore } from './store.js';

/**
 * In-memory repository mimicking the DynamoDB single-table layout and
 * conditional-write deduplication semantics for local zero-AWS mock mode.
 */
export class MemoryStore implements FogModeStore {
  private stations = new Map<string, Station>(SEED_STATIONS.map((s) => [s.code, s]));
  private journeys = new Map<string, Journey>();
  private trainUpdates = new Map<string, NormalizedTrainUpdate[]>();
  private evaluations = new Map<string, RiskEvaluation[]>();
  private hysteresis = new Map<string, HysteresisState>();
  private transitions = new Map<string, RiskTransition[]>();
  private alerts = new Map<string, AlertRecord[]>();
  private alertIndex = new Map<string, string>(); // alertId -> journeyId
  private dedupFingerprints = new Set<string>(); // simulates ConditionExpression attribute_not_exists
  private deliveries = new Map<string, DeliveryRecord[]>();
  private simStates = new Map<string, SimulationState>();
  private providerHealth = new Map<string, ProviderHealth>();

  async getStations(): Promise<Station[]> {
    return Array.from(this.stations.values());
  }

  async getStation(code: string): Promise<Station | null> {
    return this.stations.get(code.toUpperCase()) ?? null;
  }

  async listJourneys(userId?: string): Promise<Journey[]> {
    const all = Array.from(this.journeys.values());
    return userId ? all.filter((j) => j.userId === userId) : all;
  }

  async listActiveJourneys(): Promise<Journey[]> {
    return Array.from(this.journeys.values())
      .filter((j) => j.active)
      .sort(
        (a, b) =>
          Date.parse(a.trainB.scheduledDepartureUtc) - Date.parse(b.trainB.scheduledDepartureUtc),
      );
  }

  async getJourney(id: string): Promise<Journey | null> {
    return this.journeys.get(id) ?? null;
  }

  async putJourney(journey: Journey): Promise<void> {
    this.journeys.set(journey.id, { ...journey });
  }

  async deleteJourney(id: string): Promise<boolean> {
    const existed = this.journeys.delete(id);
    if (existed) {
      this.evaluations.delete(id);
      this.transitions.delete(id);
      this.hysteresis.delete(id);
      this.alerts.delete(id);
      this.deliveries.delete(id);
      this.simStates.delete(id);
    }
    return existed;
  }

  async putTrainUpdate(update: NormalizedTrainUpdate): Promise<void> {
    const key = `${update.trainNo}#${update.serviceDate}`;
    const list = this.trainUpdates.get(key) ?? [];
    list.push({ ...update });
    if (list.length > 80) list.splice(0, list.length - 80);
    this.trainUpdates.set(key, list);
  }

  async getRecentTrainUpdates(
    trainNo: string,
    serviceDate: string,
    limit = 20,
  ): Promise<NormalizedTrainUpdate[]> {
    const key = `${trainNo}#${serviceDate}`;
    const list = this.trainUpdates.get(key) ?? [];
    return list.slice(-limit);
  }

  async putRiskEvaluation(evaluation: RiskEvaluation): Promise<void> {
    const list = this.evaluations.get(evaluation.journeyId) ?? [];
    list.push({ ...evaluation });
    if (list.length > 200) list.splice(0, list.length - 200);
    this.evaluations.set(evaluation.journeyId, list);
  }

  async getRiskEvaluations(journeyId: string, limit = 100): Promise<RiskEvaluation[]> {
    const list = this.evaluations.get(journeyId) ?? [];
    return list.slice(-limit);
  }

  async getHysteresisState(journeyId: string): Promise<HysteresisState | null> {
    return this.hysteresis.get(journeyId) ?? null;
  }

  async putHysteresisState(journeyId: string, state: HysteresisState): Promise<void> {
    this.hysteresis.set(journeyId, { ...state });
  }

  async putRiskTransition(transition: RiskTransition): Promise<void> {
    const list = this.transitions.get(transition.journeyId) ?? [];
    list.push({ ...transition });
    this.transitions.set(transition.journeyId, list);
  }

  async getRiskTransitions(journeyId: string, limit = 50): Promise<RiskTransition[]> {
    const list = this.transitions.get(journeyId) ?? [];
    return list.slice(-limit).reverse();
  }

  async putAlertIfNew(alert: AlertRecord): Promise<boolean> {
    const dedupKey = `${alert.journeyId}::${alert.fingerprint}`;
    if (this.dedupFingerprints.has(dedupKey)) {
      return false;
    }
    this.dedupFingerprints.add(dedupKey);
    const list = this.alerts.get(alert.journeyId) ?? [];
    list.unshift({ ...alert });
    this.alerts.set(alert.journeyId, list);
    this.alertIndex.set(alert.id, alert.journeyId);
    return true;
  }

  async getAlerts(journeyId: string, limit = 50): Promise<AlertRecord[]> {
    const list = this.alerts.get(journeyId) ?? [];
    return list.slice(0, limit);
  }

  async markAlertRead(alertId: string): Promise<AlertRecord | null> {
    const journeyId = this.alertIndex.get(alertId);
    if (!journeyId) return null;
    const list = this.alerts.get(journeyId) ?? [];
    const target = list.find((a) => a.id === alertId);
    if (!target) return null;
    target.read = true;
    return { ...target };
  }

  async putDeliveryRecord(record: DeliveryRecord): Promise<void> {
    const list = this.deliveries.get(record.journeyId) ?? [];
    const idx = list.findIndex((d) => d.id === record.id);
    if (idx >= 0) {
      list[idx] = { ...record };
    } else {
      list.unshift({ ...record });
    }
    this.deliveries.set(record.journeyId, list);
  }

  async getDeliveryRecords(journeyId: string): Promise<DeliveryRecord[]> {
    return this.deliveries.get(journeyId) ?? [];
  }

  async getSimulationState(journeyId: string): Promise<SimulationState | null> {
    const s = this.simStates.get(journeyId);
    return s ? { ...s } : null;
  }

  async putSimulationState(state: SimulationState): Promise<void> {
    this.simStates.set(state.journeyId, { ...state });
  }

  async putProviderHealth(health: ProviderHealth): Promise<void> {
    this.providerHealth.set(health.providerId, { ...health });
  }

  async getLatestProviderHealth(providerId: string): Promise<ProviderHealth | null> {
    return this.providerHealth.get(providerId) ?? null;
  }

  clearDedupForJourney(journeyId: string): void {
    const prefix = `${journeyId}::`;
    for (const key of this.dedupFingerprints) {
      if (key.startsWith(prefix)) this.dedupFingerprints.delete(key);
    }
  }
}
