import type { ScheduledEvent } from 'aws-lambda';
import { DynamoStore } from '../dynamoStore.js';
import { SnsNotifier } from '../notifier.js';
import { FogModeService } from '../service.js';

const tableName = process.env.TABLE_NAME ?? 'FogModeTable';

const service = new FogModeService(
  new DynamoStore(tableName),
  new SnsNotifier({
    info: process.env.SNS_INFO_TOPIC_ARN,
    warning: process.env.SNS_WARNING_TOPIC_ARN,
    urgent: process.env.SNS_URGENT_TOPIC_ARN,
  }),
);

/**
 * EventBridge Scheduler target Lambda running every 1 minute.
 * Reads active journeys via DynamoDB GSI1, runs pure risk engine,
 * applies alert engine + conditional write dedup, and dispatches SNS emails.
 */
export async function handler(event: ScheduledEvent): Promise<{ evaluated: number; journeyIds: string[] }> {
  const startMs = Date.now();
  await service.ensureDemoSeeded();
  const result = await service.runMonitorSweep(event.time ?? new Date().toISOString());
  console.log(
    JSON.stringify({
      msg: 'fog-mode-monitor-sweep',
      evaluated: result.evaluated,
      journeyIds: result.journeyIds,
      durationMs: Date.now() - startMs,
    }),
  );
  return result;
}
