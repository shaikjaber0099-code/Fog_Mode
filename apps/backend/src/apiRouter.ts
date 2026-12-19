import {
  CreateJourneySchema,
  PatchJourneySchema,
  SimInjectRequestSchema,
  SimScenarioRequestSchema,
  SIMULATION_SCENARIOS,
} from '@fog-mode/shared';
import type { FogModeService } from './service.js';
import { fetchRailRadarTrain } from './railradar.js';

export interface HttpRequest {
  method: string;
  path: string;
  query: Record<string, string | undefined>;
  body: string | null;
}

export interface HttpResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

function json(statusCode: number, data: unknown, corsOrigin: string): HttpResponse {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    },
    body: JSON.stringify(data),
  };
}

function parseJsonBody(body: string | null): unknown {
  if (!body) return {};
  return JSON.parse(body);
}

/**
 * Framework-agnostic HTTP router implementing all PRD Section 13 endpoints.
 * Shared identically by localServer.ts and the AWS API Gateway Lambda handler.
 */
export async function handleApiRequest(
  service: FogModeService,
  req: HttpRequest,
  corsOrigin = process.env.ALLOWED_ORIGIN ?? '*',
): Promise<HttpResponse> {
  const method = req.method.toUpperCase();
  // Strip optional /api prefix used by Vite dev proxy
  const rawPath = req.path.replace(/^\/api(?=\/|$)/, '') || '/';
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;

  if (method === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
        'Access-Control-Allow-Origin': corsOrigin,
        'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      },
      body: '',
    };
  }

  try {
    // Health
    if (method === 'GET' && path === '/health') {
      const nowUtc = new Date().toISOString();
      return json(
        200,
        {
          ok: true,
          service: 'fog-mode-api',
          mode: process.env.TABLE_NAME ? 'aws-dynamodb' : 'local-memory',
          simulated: true,
          serverTimeUtc: nowUtc,
          providerHealth: service.provider.getHealth(nowUtc),
        },
        corsOrigin,
      );
    }

    // Stations
    if (method === 'GET' && path === '/stations') {
      return json(200, { stations: await service.getStations(), simulated: true }, corsOrigin);
    }

    // Train search
    if (method === 'GET' && path === '/trains/search') {
      const result = await service.searchTrains(
        req.query.from ?? '',
        req.query.to ?? '',
        req.query.date ?? '',
      );
      return json(200, result, corsOrigin);
    }

    // Live train proxy (RailRadar API — server-side key only, NEVER sent to browser)
    const liveTrainMatch = path.match(/^\/train\/([^/]+)$/);
    if (method === 'GET' && liveTrainMatch) {
      const trainNumber = decodeURIComponent(liveTrainMatch[1]);
      const result = await fetchRailRadarTrain({
        trainNumber,
        stationCode: req.query.station,
        date: req.query.date,
      });
      if (!result.ok) {
        return json(result.statusCode, { error: result.error }, corsOrigin);
      }
      return json(200, result.data, corsOrigin);
    }

    // Simulator scenarios metadata
    if (method === 'GET' && path === '/sim/scenarios') {
      return json(200, { scenarios: SIMULATION_SCENARIOS, simulated: true }, corsOrigin);
    }

    // Journeys collection
    if (path === '/journeys') {
      if (method === 'GET') {
        return json(200, { journeys: await service.listJourneys(), simulated: true }, corsOrigin);
      }
      if (method === 'POST') {
        const parsed = CreateJourneySchema.safeParse(parseJsonBody(req.body));
        if (!parsed.success) {
          return json(400, { error: 'Invalid journey payload', issues: parsed.error.issues }, corsOrigin);
        }
        const created = await service.createJourney(parsed.data);
        return json(201, { journey: created, simulated: true }, corsOrigin);
      }
    }

    // Journey sub-routes
    const journeySubMatch = path.match(/^\/journeys\/([^/]+)(?:\/(status|history|alternatives|alerts))?$/);
    if (journeySubMatch) {
      const journeyId = decodeURIComponent(journeySubMatch[1]);
      const sub = journeySubMatch[2];

      if (!sub) {
        if (method === 'GET') {
          const j = await service.getJourney(journeyId);
          return j
            ? json(200, { journey: j, simulated: j.simulated }, corsOrigin)
            : json(404, { error: 'Journey not found' }, corsOrigin);
        }
        if (method === 'PATCH') {
          const parsed = PatchJourneySchema.safeParse(parseJsonBody(req.body));
          if (!parsed.success) {
            return json(400, { error: 'Invalid patch payload', issues: parsed.error.issues }, corsOrigin);
          }
          const updated = await service.patchJourney(journeyId, parsed.data);
          return updated
            ? json(200, { journey: updated, simulated: updated.simulated }, corsOrigin)
            : json(404, { error: 'Journey not found' }, corsOrigin);
        }
        if (method === 'DELETE') {
          const ok = await service.deleteJourney(journeyId);
          return ok
            ? json(200, { deleted: true }, corsOrigin)
            : json(404, { error: 'Journey not found' }, corsOrigin);
        }
      }

      if (sub === 'status' && method === 'GET') {
        const payload = await service.getJourneyStatus(journeyId);
        return payload
          ? json(200, payload, corsOrigin)
          : json(404, { error: 'Journey not found' }, corsOrigin);
      }

      if (sub === 'history' && method === 'GET') {
        const payload = await service.getJourneyHistory(journeyId);
        return payload
          ? json(200, payload, corsOrigin)
          : json(404, { error: 'Journey not found' }, corsOrigin);
      }

      if (sub === 'alternatives' && method === 'GET') {
        const payload = await service.getJourneyAlternatives(journeyId);
        return payload
          ? json(200, payload, corsOrigin)
          : json(404, { error: 'Journey not found' }, corsOrigin);
      }

      if (sub === 'alerts' && method === 'GET') {
        const payload = await service.getJourneyAlerts(journeyId);
        return payload
          ? json(200, payload, corsOrigin)
          : json(404, { error: 'Journey not found' }, corsOrigin);
      }
    }

    // Mark alert read
    const alertReadMatch = path.match(/^\/alerts\/([^/]+)\/read$/);
    if (alertReadMatch && method === 'POST') {
      const alertId = decodeURIComponent(alertReadMatch[1]);
      const updated = await service.markAlertRead(alertId);
      return updated
        ? json(200, { alert: updated }, corsOrigin)
        : json(404, { error: 'Alert not found' }, corsOrigin);
    }

    // Simulator controls
    if (path === '/sim/scenario' && method === 'POST') {
      const parsed = SimScenarioRequestSchema.safeParse(parseJsonBody(req.body));
      if (!parsed.success) {
        return json(400, { error: 'Invalid scenario payload', issues: parsed.error.issues }, corsOrigin);
      }
      const status = await service.setScenario(parsed.data);
      return status
        ? json(200, status, corsOrigin)
        : json(404, { error: 'Journey not found' }, corsOrigin);
    }

    if (path === '/sim/inject' && method === 'POST') {
      const parsed = SimInjectRequestSchema.safeParse(parseJsonBody(req.body));
      if (!parsed.success) {
        return json(400, { error: 'Invalid inject payload', issues: parsed.error.issues }, corsOrigin);
      }
      const status = await service.injectSimulation(parsed.data);
      return status
        ? json(200, status, corsOrigin)
        : json(404, { error: 'Journey not found' }, corsOrigin);
    }

    return json(404, { error: `Route not found: ${method} ${path}` }, corsOrigin);
  } catch (err: unknown) {
    console.error('[fog-mode-api] unhandled error:', err);
    return json(
      500,
      {
        error: 'Internal server error',
        message: err instanceof Error ? err.message : 'Unexpected failure',
      },
      corsOrigin,
    );
  }
}
