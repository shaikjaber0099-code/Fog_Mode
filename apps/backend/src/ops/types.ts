import type { Journey, RiskEvaluation } from '@fog-mode/shared';

export interface OpsTrainRecord {
  trainNo: string;
  name: string;
  fromCode: string;
  toCode: string;
  stops: Array<{ code: string; arr: string; dep: string }>;
  delayMinutes: number;
  source: 'seed' | 'admin';
  updatedAtUtc: string;
}

export interface OpsJourneyRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  journey: Journey;
  evaluation: RiskEvaluation;
  updatedAtUtc: string;
}

export interface OpsAlertRecord {
  id: string;
  journeyId: string;
  trainNo: string;
  badge: 'ALTERNATIVE' | 'CRITICAL' | 'INFO' | 'INSUFFICIENT_DATA';
  title: string;
  body: string;
  status: 'open' | 'acknowledged' | 'resolved';
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface OpsAuditLog {
  id: string;
  userId: string;
  userEmail: string;
  role: 'passenger' | 'admin';
  action: string;
  detail: string;
  atUtc: string;
}

export interface OpsSnapshot {
  trains: OpsTrainRecord[];
  journeys: OpsJourneyRecord[];
  alerts: OpsAlertRecord[];
  auditLogs: OpsAuditLog[];
  storeMode: 'mock' | 'dynamodb';
}

export interface OpsStoreAdapter {
  readonly mode: 'mock' | 'dynamodb';
  getSnapshot(): Promise<OpsSnapshot>;
  upsertJourney(rec: OpsJourneyRecord): Promise<void>;
  listJourneys(): Promise<OpsJourneyRecord[]>;
  upsertTrain(train: OpsTrainRecord): Promise<void>;
  setTrainDelay(trainNo: string, delayMinutes: number): Promise<OpsTrainRecord | null>;
  listTrains(): Promise<OpsTrainRecord[]>;
  upsertAlert(alert: OpsAlertRecord): Promise<void>;
  updateAlertStatus(id: string, status: OpsAlertRecord['status']): Promise<OpsAlertRecord | null>;
  appendAudit(entry: Omit<OpsAuditLog, 'id' | 'atUtc'>): Promise<OpsAuditLog>;
  listAuditLogs(): Promise<OpsAuditLog[]>;
}
