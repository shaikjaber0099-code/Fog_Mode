import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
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
 * AWS DynamoDB single-table implementation matching PRD Section 12:
 * - PK=USER#id,        SK=JOURNEY#id      (GSI1PK=ACTIVE, GSI1SK=trainB departure)
 * - PK=STATION#code,   SK=CONFIG
 * - PK=TRAIN#no#date,  SK=UPDATE#ts       (TTL 48h)
 * - PK=JOURNEY#id,     SK=RISK#ts
 * - PK=JOURNEY#id,     SK=HYSTERESIS
 * - PK=JOURNEY#id,     SK=TRANS#ts
 * - PK=JOURNEY#id,     SK=ALERT#ts        (+ DEDUP#fingerprint conditional write)
 * - PK=ALERT#id,       SK=DELIVERY#chan
 * - PK=PROVIDER#id,    SK=HEALTH#ts
 * - PK=SIM#journey,    SK=STATE
 */
export class DynamoStore implements FogModeStore {
  private readonly doc: DynamoDBDocumentClient;
  private readonly tableName: string;

  constructor(tableName: string, client?: DynamoDBClient) {
    this.tableName = tableName;
    this.doc = DynamoDBDocumentClient.from(client ?? new DynamoDBClient({}), {
      marshallOptions: { removeUndefinedValues: true },
    });
  }

  async getStations(): Promise<Station[]> {
    return SEED_STATIONS;
  }

  async getStation(code: string): Promise<Station | null> {
    const res = await this.doc.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: `STATION#${code.toUpperCase()}`, SK: 'CONFIG' },
      }),
    );
    if (res.Item?.data) return res.Item.data as Station;
    return SEED_STATIONS.find((s) => s.code === code.toUpperCase()) ?? null;
  }

  async listJourneys(userId = 'demo-user'): Promise<Journey[]> {
    const res = await this.doc.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: {
          ':pk': `USER#${userId}`,
          ':sk': 'JOURNEY#',
        },
      }),
    );
    return (res.Items ?? []).map((i) => i.data as Journey);
  }

  async listActiveJourneys(): Promise<Journey[]> {
    const res = await this.doc.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk',
        ExpressionAttributeValues: { ':pk': 'ACTIVE' },
        ScanIndexForward: true,
      }),
    );
    return (res.Items ?? []).map((i) => i.data as Journey);
  }

  async getJourney(id: string): Promise<Journey | null> {
    const res = await this.doc.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: `JOURNEY_META#${id}`, SK: 'META' },
      }),
    );
    return (res.Item?.data as Journey) ?? null;
  }

  async putJourney(journey: Journey): Promise<void> {
    const ttlSeconds = Math.floor(Date.now() / 1000) + 30 * 24 * 3600;
    const item = {
      PK: `USER#${journey.userId}`,
      SK: `JOURNEY#${journey.id}`,
      ...(journey.active
        ? { GSI1PK: 'ACTIVE', GSI1SK: journey.trainB.scheduledDepartureUtc }
        : {}),
      entityType: 'Journey',
      ttl: ttlSeconds,
      data: journey,
    };
    const metaItem = {
      PK: `JOURNEY_META#${journey.id}`,
      SK: 'META',
      entityType: 'JourneyMeta',
      ttl: ttlSeconds,
      data: journey,
    };
    await this.doc.send(
      new TransactWriteCommand({
        TransactItems: [
          { Put: { TableName: this.tableName, Item: item } },
          { Put: { TableName: this.tableName, Item: metaItem } },
        ],
      }),
    );
  }

  async deleteJourney(id: string): Promise<boolean> {
    const existing = await this.getJourney(id);
    if (!existing) return false;
    await this.doc.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Delete: {
              TableName: this.tableName,
              Key: { PK: `USER#${existing.userId}`, SK: `JOURNEY#${id}` },
            },
          },
          {
            Delete: {
              TableName: this.tableName,
              Key: { PK: `JOURNEY_META#${id}`, SK: 'META' },
            },
          },
        ],
      }),
    );
    return true;
  }

  async putTrainUpdate(update: NormalizedTrainUpdate): Promise<void> {
    const ttl = Math.floor(Date.now() / 1000) + 48 * 3600; // 48-hour TTL per PRD
    await this.doc.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `TRAIN#${update.trainNo}#${update.serviceDate}`,
          SK: `UPDATE#${update.updateTimestampUtc}`,
          entityType: 'TrainUpdate',
          ttl,
          data: update,
        },
      }),
    );
  }

  async getRecentTrainUpdates(
    trainNo: string,
    serviceDate: string,
    limit = 20,
  ): Promise<NormalizedTrainUpdate[]> {
    const res = await this.doc.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: {
          ':pk': `TRAIN#${trainNo}#${serviceDate}`,
          ':sk': 'UPDATE#',
        },
        ScanIndexForward: false,
        Limit: limit,
      }),
    );
    return (res.Items ?? []).map((i) => i.data as NormalizedTrainUpdate).reverse();
  }

  async putRiskEvaluation(evaluation: RiskEvaluation): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `JOURNEY#${evaluation.journeyId}`,
          SK: `RISK#${evaluation.evaluatedAtUtc}`,
          entityType: 'RiskEvaluation',
          ttl: Math.floor(Date.now() / 1000) + 7 * 24 * 3600,
          data: evaluation,
        },
      }),
    );
  }

  async getRiskEvaluations(journeyId: string, limit = 100): Promise<RiskEvaluation[]> {
    const res = await this.doc.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: {
          ':pk': `JOURNEY#${journeyId}`,
          ':sk': 'RISK#',
        },
        ScanIndexForward: false,
        Limit: limit,
      }),
    );
    return (res.Items ?? []).map((i) => i.data as RiskEvaluation).reverse();
  }

  async getHysteresisState(journeyId: string): Promise<HysteresisState | null> {
    const res = await this.doc.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: `JOURNEY#${journeyId}`, SK: 'HYSTERESIS' },
      }),
    );
    return (res.Item?.data as HysteresisState) ?? null;
  }

  async putHysteresisState(journeyId: string, state: HysteresisState): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `JOURNEY#${journeyId}`,
          SK: 'HYSTERESIS',
          entityType: 'Hysteresis',
          data: state,
        },
      }),
    );
  }

  async putRiskTransition(transition: RiskTransition): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `JOURNEY#${transition.journeyId}`,
          SK: `TRANS#${transition.timestampUtc}`,
          entityType: 'RiskTransition',
          data: transition,
        },
      }),
    );
  }

  async getRiskTransitions(journeyId: string, limit = 50): Promise<RiskTransition[]> {
    const res = await this.doc.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: {
          ':pk': `JOURNEY#${journeyId}`,
          ':sk': 'TRANS#',
        },
        ScanIndexForward: false,
        Limit: limit,
      }),
    );
    return (res.Items ?? []).map((i) => i.data as RiskTransition);
  }

  /**
   * Transactional conditional write guarantees the exact same fingerprint is
   * never written or dispatched twice across concurrent Lambda invocations.
   */
  async putAlertIfNew(alert: AlertRecord): Promise<boolean> {
    const ttl = Math.floor(Date.now() / 1000) + 24 * 3600;
    try {
      await this.doc.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: this.tableName,
                Item: {
                  PK: `JOURNEY#${alert.journeyId}`,
                  SK: `DEDUP#${alert.fingerprint}`,
                  entityType: 'AlertDedup',
                  ttl,
                },
                ConditionExpression: 'attribute_not_exists(PK)',
              },
            },
            {
              Put: {
                TableName: this.tableName,
                Item: {
                  PK: `JOURNEY#${alert.journeyId}`,
                  SK: `ALERT#${alert.timestampUtc}`,
                  entityType: 'Alert',
                  data: alert,
                },
              },
            },
            {
              Put: {
                TableName: this.tableName,
                Item: {
                  PK: `ALERT_REF#${alert.id}`,
                  SK: 'META',
                  entityType: 'AlertRef',
                  data: { journeyId: alert.journeyId, sk: `ALERT#${alert.timestampUtc}` },
                },
              },
            },
          ],
        }),
      );
      return true;
    } catch (err: unknown) {
      const name = (err as { name?: string })?.name;
      if (name === 'TransactionCanceledException' || name === 'ConditionalCheckFailedException') {
        return false;
      }
      throw err;
    }
  }

  async getAlerts(journeyId: string, limit = 50): Promise<AlertRecord[]> {
    const res = await this.doc.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: {
          ':pk': `JOURNEY#${journeyId}`,
          ':sk': 'ALERT#',
        },
        ScanIndexForward: false,
        Limit: limit,
      }),
    );
    return (res.Items ?? []).map((i) => i.data as AlertRecord);
  }

  async markAlertRead(alertId: string): Promise<AlertRecord | null> {
    const ref = await this.doc.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: `ALERT_REF#${alertId}`, SK: 'META' },
      }),
    );
    const meta = ref.Item?.data as { journeyId: string; sk: string } | undefined;
    if (!meta) return null;

    const updated = await this.doc.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { PK: `JOURNEY#${meta.journeyId}`, SK: meta.sk },
        UpdateExpression: 'SET #d.#r = :t',
        ExpressionAttributeNames: { '#d': 'data', '#r': 'read' },
        ExpressionAttributeValues: { ':t': true },
        ReturnValues: 'ALL_NEW',
      }),
    );
    return (updated.Attributes?.data as AlertRecord) ?? null;
  }

  async putDeliveryRecord(record: DeliveryRecord): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `ALERT#${record.alertId}`,
          SK: `DELIVERY#${record.channel}`,
          GSI1PK: `DELIVERY_JOURNEY#${record.journeyId}`,
          GSI1SK: record.lastAttemptAtUtc,
          entityType: 'DeliveryRecord',
          data: record,
        },
      }),
    );
  }

  async getDeliveryRecords(journeyId: string): Promise<DeliveryRecord[]> {
    const res = await this.doc.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk',
        ExpressionAttributeValues: { ':pk': `DELIVERY_JOURNEY#${journeyId}` },
        ScanIndexForward: false,
      }),
    );
    return (res.Items ?? []).map((i) => i.data as DeliveryRecord);
  }

  async getSimulationState(journeyId: string): Promise<SimulationState | null> {
    const res = await this.doc.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: `SIM#${journeyId}`, SK: 'STATE' },
      }),
    );
    return (res.Item?.data as SimulationState) ?? null;
  }

  async putSimulationState(state: SimulationState): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `SIM#${state.journeyId}`,
          SK: 'STATE',
          entityType: 'SimulationState',
          data: state,
        },
      }),
    );
  }

  async putProviderHealth(health: ProviderHealth): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PROVIDER#${health.providerId}`,
          SK: `HEALTH#${health.lastSuccessUtc ?? new Date().toISOString()}`,
          entityType: 'ProviderHealth',
          data: health,
        },
      }),
    );
  }

  async getLatestProviderHealth(providerId: string): Promise<ProviderHealth | null> {
    const res = await this.doc.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: {
          ':pk': `PROVIDER#${providerId}`,
          ':sk': 'HEALTH#',
        },
        ScanIndexForward: false,
        Limit: 1,
      }),
    );
    return (res.Items?.[0]?.data as ProviderHealth) ?? null;
  }
}

export { DeleteCommand };
