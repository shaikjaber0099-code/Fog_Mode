import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { handleApiRequest } from '../apiRouter.js';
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

let seeded = false;

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  if (!seeded) {
    await service.ensureDemoSeeded();
    seeded = true;
  }

  const response = await handleApiRequest(service, {
    method: event.requestContext.http.method,
    path: event.rawPath,
    query: event.queryStringParameters ?? {},
    body: event.body ?? null,
  });

  return {
    statusCode: response.statusCode,
    headers: response.headers,
    body: response.body,
  };
}
