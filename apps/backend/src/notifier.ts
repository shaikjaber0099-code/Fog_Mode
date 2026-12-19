import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import {
  RISK_CONFIG,
  type AlertRecord,
  type AlertUrgency,
  type DeliveryRecord,
} from '@fog-mode/shared';

export interface AlertNotifier {
  deliver(alert: AlertRecord, recipientEmail: string | undefined, nowUtc: string): Promise<DeliveryRecord[]>;
}

/**
 * Local mock notifier: always records in-app delivery and simulates SNS email
 * dispatch so judges see exact delivery records without AWS credentials.
 */
export class MockNotifier implements AlertNotifier {
  async deliver(
    alert: AlertRecord,
    recipientEmail: string | undefined,
    nowUtc: string,
  ): Promise<DeliveryRecord[]> {
    const records: DeliveryRecord[] = [
      {
        id: `del-${alert.id}-in_app`,
        alertId: alert.id,
        journeyId: alert.journeyId,
        channel: 'in_app',
        status: 'delivered',
        attempts: 1,
        lastAttemptAtUtc: nowUtc,
        recipient: 'in-app-inbox',
        simulated: alert.simulated,
      },
    ];

    if (!alert.inAppOnly && recipientEmail) {
      records.push({
        id: `del-${alert.id}-email`,
        alertId: alert.id,
        journeyId: alert.journeyId,
        channel: 'email',
        status: 'delivered',
        attempts: 1,
        lastAttemptAtUtc: nowUtc,
        recipient: recipientEmail,
        simulated: true,
      });
    }

    return records;
  }
}

/**
 * Production AWS SNS notifier publishing to topic-per-urgency (info/warning/urgent)
 * with up to 3 retry attempts. In-app alert is always stored even if SNS fails.
 */
export class SnsNotifier implements AlertNotifier {
  private readonly sns: SNSClient;
  private readonly topicArnByUrgency: Record<AlertUrgency, string | undefined>;

  constructor(
    topicArnByUrgency: Record<AlertUrgency, string | undefined>,
    snsClient?: SNSClient,
  ) {
    this.sns = snsClient ?? new SNSClient({});
    this.topicArnByUrgency = topicArnByUrgency;
  }

  async deliver(
    alert: AlertRecord,
    recipientEmail: string | undefined,
    nowUtc: string,
  ): Promise<DeliveryRecord[]> {
    const records: DeliveryRecord[] = [
      {
        id: `del-${alert.id}-in_app`,
        alertId: alert.id,
        journeyId: alert.journeyId,
        channel: 'in_app',
        status: 'delivered',
        attempts: 1,
        lastAttemptAtUtc: nowUtc,
        recipient: 'in-app-inbox',
        simulated: alert.simulated,
      },
    ];

    if (alert.inAppOnly) return records;

    const topicArn = this.topicArnByUrgency[alert.urgency];
    if (!topicArn) {
      records.push({
        id: `del-${alert.id}-email`,
        alertId: alert.id,
        journeyId: alert.journeyId,
        channel: 'email',
        status: 'failed',
        attempts: 1,
        lastAttemptAtUtc: nowUtc,
        recipient: recipientEmail ?? 'sns-topic-missing',
        errorMessage: `SNS topic ARN not configured for urgency=${alert.urgency}`,
        simulated: alert.simulated,
      });
      return records;
    }

    let attempts = 0;
    let lastError = '';
    while (attempts < RISK_CONFIG.maxDeliveryRetries) {
      attempts += 1;
      try {
        await this.sns.send(
          new PublishCommand({
            TopicArn: topicArn,
            Subject: alert.title.slice(0, 100),
            Message: [
              alert.title,
              '',
              alert.message,
              alert.actionInstruction ? `\nACTION: ${alert.actionInstruction}` : '',
              '',
              `Reason: ${alert.reason}`,
              alert.simulated ? 'Data source: SIMULATED (not official live railway data).' : '',
              'Note: Availability not verified. Fog Mode does not sell tickets.',
            ]
              .filter(Boolean)
              .join('\n'),
          }),
        );
        records.push({
          id: `del-${alert.id}-email`,
          alertId: alert.id,
          journeyId: alert.journeyId,
          channel: 'email',
          status: 'delivered',
          attempts,
          lastAttemptAtUtc: nowUtc,
          recipient: recipientEmail ?? topicArn,
          simulated: alert.simulated,
        });
        return records;
      } catch (err: unknown) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    records.push({
      id: `del-${alert.id}-email`,
      alertId: alert.id,
      journeyId: alert.journeyId,
      channel: 'email',
      status: 'failed',
      attempts,
      lastAttemptAtUtc: nowUtc,
      recipient: recipientEmail ?? topicArn,
      errorMessage: lastError,
      simulated: alert.simulated,
    });
    return records;
  }
}
