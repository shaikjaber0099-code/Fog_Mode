import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type {
  OpsAlertRecord,
  OpsAuditLog,
  OpsJourneyRecord,
  OpsSnapshot,
  OpsStoreAdapter,
  OpsTrainRecord,
} from './types.js';

function createMockOpsStore(): OpsStoreAdapter {
  const trains = new Map<string, OpsTrainRecord>();
  const journeys = new Map<string, OpsJourneyRecord>();
  const alerts = new Map<string, OpsAlertRecord>();
  const auditLogs: OpsAuditLog[] = [];

  return {
    mode: 'mock',

    async getSnapshot(): Promise<OpsSnapshot> {
      return {
        trains: Array.from(trains.values()),
        journeys: Array.from(journeys.values()).sort((a, b) =>
          b.updatedAtUtc.localeCompare(a.updatedAtUtc),
        ),
        alerts: Array.from(alerts.values()).sort((a, b) =>
          b.createdAtUtc.localeCompare(a.createdAtUtc),
        ),
        auditLogs: auditLogs.slice(0, 100),
        storeMode: 'mock',
      };
    },

    async upsertJourney(rec) {
      journeys.set(rec.id, rec);
    },

    async listJourneys() {
      return Array.from(journeys.values()).sort((a, b) =>
        b.updatedAtUtc.localeCompare(a.updatedAtUtc),
      );
    },

    async upsertTrain(train) {
      trains.set(train.trainNo, train);
    },

    async setTrainDelay(trainNo, delayMinutes) {
      const existing = trains.get(trainNo);
      const updated: OpsTrainRecord = existing
        ? { ...existing, delayMinutes, updatedAtUtc: new Date().toISOString() }
        : {
            trainNo,
            name: `Train ${trainNo}`,
            fromCode: 'SC',
            toCode: 'BZA',
            stops: [],
            delayMinutes,
            source: 'admin',
            updatedAtUtc: new Date().toISOString(),
          };
      trains.set(trainNo, updated);
      return updated;
    },

    async listTrains() {
      return Array.from(trains.values());
    },

    async upsertAlert(alert) {
      alerts.set(alert.id, alert);
    },

    async updateAlertStatus(id, status) {
      const existing = alerts.get(id);
      if (!existing) return null;
      const updated: OpsAlertRecord = {
        ...existing,
        status,
        updatedAtUtc: new Date().toISOString(),
      };
      alerts.set(id, updated);
      return updated;
    },

    async appendAudit(entry) {
      const rec: OpsAuditLog = {
        id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        atUtc: new Date().toISOString(),
        ...entry,
      };
      auditLogs.unshift(rec);
      if (auditLogs.length > 250) auditLogs.length = 250;
      return rec;
    },

    async listAuditLogs() {
      return auditLogs.slice(0, 100);
    },
  };
}

function createDynamoOpsStore(tableName: string): OpsStoreAdapter {
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}));
  const mockFallback = createMockOpsStore();

  async function putItem(pk: string, sk: string, payload: unknown) {
    await doc.send(
      new PutCommand({
        TableName: tableName,
        Item: { PK: pk, SK: sk, payload, updatedAtUtc: new Date().toISOString() },
      }),
    );
  }

  async function queryByPk<T>(pk: string): Promise<T[]> {
    const res = await doc.send(
      new QueryCommand({
        TableName: tableName,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': pk },
      }),
    );
    return (res.Items ?? []).map((i) => i.payload as T);
  }

  return {
    mode: 'dynamodb',

    async getSnapshot() {
      const [trains, journeys, alerts, auditLogs] = await Promise.all([
        queryByPk<OpsTrainRecord>('OPS#TRAIN'),
        queryByPk<OpsJourneyRecord>('OPS#JOURNEY'),
        queryByPk<OpsAlertRecord>('OPS#ALERT'),
        queryByPk<OpsAuditLog>('OPS#AUDIT'),
      ]);
      return {
        trains,
        journeys,
        alerts,
        auditLogs: auditLogs.sort((a, b) => b.atUtc.localeCompare(a.atUtc)).slice(0, 100),
        storeMode: 'dynamodb',
      };
    },

    async upsertJourney(rec) {
      await mockFallback.upsertJourney(rec);
      await putItem('OPS#JOURNEY', rec.id, rec);
    },

    async listJourneys() {
      return queryByPk<OpsJourneyRecord>('OPS#JOURNEY');
    },

    async upsertTrain(train) {
      await mockFallback.upsertTrain(train);
      await putItem('OPS#TRAIN', train.trainNo, train);
    },

    async setTrainDelay(trainNo, delayMinutes) {
      const updated = await mockFallback.setTrainDelay(trainNo, delayMinutes);
      if (updated) await putItem('OPS#TRAIN', trainNo, updated);
      return updated;
    },

    async listTrains() {
      return queryByPk<OpsTrainRecord>('OPS#TRAIN');
    },

    async upsertAlert(alert) {
      await mockFallback.upsertAlert(alert);
      await putItem('OPS#ALERT', alert.id, alert);
    },

    async updateAlertStatus(id, status) {
      const existing = (await queryByPk<OpsAlertRecord>('OPS#ALERT')).find((a) => a.id === id);
      if (!existing) return null;
      const updated: OpsAlertRecord = { ...existing, status, updatedAtUtc: new Date().toISOString() };
      await putItem('OPS#ALERT', id, updated);
      return updated;
    },

    async appendAudit(entry) {
      const rec = await mockFallback.appendAudit(entry);
      await putItem('OPS#AUDIT', `${rec.atUtc}#${rec.id}`, rec);
      return rec;
    },

    async listAuditLogs() {
      const list = await queryByPk<OpsAuditLog>('OPS#AUDIT');
      return list.sort((a, b) => b.atUtc.localeCompare(a.atUtc)).slice(0, 100);
    },
  };
}

let cachedStore: OpsStoreAdapter | null = null;

export function getOpsStore(): OpsStoreAdapter {
  if (cachedStore) return cachedStore;
  const mode = (process.env.OPS_STORE ?? 'mock').toLowerCase();
  const tableName = process.env.TABLE_NAME?.trim();
  if (mode === 'dynamodb' && tableName) {
    cachedStore = createDynamoOpsStore(tableName);
  } else {
    cachedStore = createMockOpsStore();
  }
  return cachedStore;
}
