import type {
  AlertRecord,
  DeliveryRecord,
  HysteresisState,
  Journey,
  NormalizedTrainUpdate,
  ProviderHealth,
  RiskEvaluation,
  RiskTransition,
  SimulationState,
  Station,
} from '@fog-mode/shared';

/**
 * Single-table repository interface implemented by both MemoryStore (local mock
 * mode with exact conditional-write semantics) and DynamoStore (AWS DynamoDB
 * single table matching PRD Section 12).
 */
export interface FogModeStore {
  getStations(): Promise<Station[]>;
  getStation(code: string): Promise<Station | null>;

  listJourneys(userId?: string): Promise<Journey[]>;
  listActiveJourneys(): Promise<Journey[]>;
  getJourney(id: string): Promise<Journey | null>;
  putJourney(journey: Journey): Promise<void>;
  deleteJourney(id: string): Promise<boolean>;

  putTrainUpdate(update: NormalizedTrainUpdate): Promise<void>;
  getRecentTrainUpdates(trainNo: string, serviceDate: string, limit?: number): Promise<NormalizedTrainUpdate[]>;

  putRiskEvaluation(evaluation: RiskEvaluation): Promise<void>;
  getRiskEvaluations(journeyId: string, limit?: number): Promise<RiskEvaluation[]>;

  getHysteresisState(journeyId: string): Promise<HysteresisState | null>;
  putHysteresisState(journeyId: string, state: HysteresisState): Promise<void>;

  putRiskTransition(transition: RiskTransition): Promise<void>;
  getRiskTransitions(journeyId: string, limit?: number): Promise<RiskTransition[]>;

  /**
   * Conditional write deduplication: stores the alert ONLY if its fingerprint
   * has not been written previously. Returns true if created, false if deduped.
   */
  putAlertIfNew(alert: AlertRecord): Promise<boolean>;
  getAlerts(journeyId: string, limit?: number): Promise<AlertRecord[]>;
  markAlertRead(alertId: string): Promise<AlertRecord | null>;

  putDeliveryRecord(record: DeliveryRecord): Promise<void>;
  getDeliveryRecords(journeyId: string): Promise<DeliveryRecord[]>;

  getSimulationState(journeyId: string): Promise<SimulationState | null>;
  putSimulationState(state: SimulationState): Promise<void>;

  putProviderHealth(health: ProviderHealth): Promise<void>;
  getLatestProviderHealth(providerId: string): Promise<ProviderHealth | null>;
}
