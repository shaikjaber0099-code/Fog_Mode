import type { HttpRequest, HttpResponse } from '../apiRouter.js';
import { authService, sanitizeText } from '../auth/authService.js';
import { getOpsStore } from './opsStore.js';
import type { OpsAlertRecord, OpsJourneyRecord, OpsTrainRecord } from './types.js';

function jsonRes(statusCode: number, data: unknown, corsOrigin: string): HttpResponse {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      'Access-Control-Allow-Credentials': 'true',
    },
    body: JSON.stringify(data),
  };
}

function parseBody(body: string | null): Record<string, unknown> {
  if (!body) return {};
  try {
    return JSON.parse(body) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function handleOpsRequest(
  req: HttpRequest,
  path: string,
  corsOrigin: string,
): Promise<HttpResponse | null> {
  const method = req.method.toUpperCase();
  const store = getOpsStore();

  // Passenger (authenticated) registers/updates their active journey in the shared store
  if (method === 'POST' && path === '/ops/journeys') {
    const auth = authService.requireRole({ ...req, path }, 'passenger');
    if (!auth.ok) return jsonRes(auth.status, { error: auth.error }, corsOrigin);

    const body = parseBody(req.body);
    const journey = body.journey as OpsJourneyRecord['journey'] | undefined;
    const evaluation = body.evaluation as OpsJourneyRecord['evaluation'] | undefined;
    if (!journey?.id || !evaluation?.status) {
      return jsonRes(400, { error: 'Invalid journey registration payload.' }, corsOrigin);
    }

    const rec: OpsJourneyRecord = {
      id: `${auth.session.user.id}:${journey.id}`,
      userId: auth.session.user.id,
      userName: sanitizeText(auth.session.user.name, 60),
      userEmail: auth.session.user.email,
      journey,
      evaluation,
      updatedAtUtc: new Date().toISOString(),
    };
    await store.upsertJourney(rec);
    return jsonRes(200, { ok: true, journey: rec }, corsOrigin);
  }

  // Public-to-authenticated-passenger read of admin-injected train delays (so passenger Live updates live!)
  if (method === 'GET' && path === '/ops/train-overrides') {
    const auth = authService.requireRole({ ...req, path }, 'passenger');
    if (!auth.ok) return jsonRes(auth.status, { error: auth.error }, corsOrigin);
    const trains = await store.listTrains();
    return jsonRes(200, { trains }, corsOrigin);
  }

  // Admin-only routes (strictly enforced server-side via requireRole('admin'))
  if (path.startsWith('/ops/')) {
    const auth = authService.requireRole({ ...req, path }, 'admin');
    if (!auth.ok) return jsonRes(auth.status, { error: auth.error }, corsOrigin);
    const actor = auth.session.user;

    if (method === 'GET' && path === '/ops/snapshot') {
      const snap = await store.getSnapshot();
      return jsonRes(200, snap, corsOrigin);
    }

    if (method === 'POST' && path === '/ops/trains') {
      const body = parseBody(req.body);
      const trainNo = sanitizeText(String(body.trainNo ?? ''), 12);
      const name = sanitizeText(String(body.name ?? ''), 60);
      const fromCode = sanitizeText(String(body.fromCode ?? ''), 8).toUpperCase();
      const toCode = sanitizeText(String(body.toCode ?? ''), 8).toUpperCase();
      if (!trainNo || !name || !fromCode || !toCode) {
        return jsonRes(400, { error: 'trainNo, name, fromCode, toCode are required.' }, corsOrigin);
      }
      const train: OpsTrainRecord = {
        trainNo,
        name,
        fromCode,
        toCode,
        stops: Array.isArray(body.stops) ? (body.stops as OpsTrainRecord['stops']) : [],
        delayMinutes: Number(body.delayMinutes ?? 0) || 0,
        source: 'admin',
        updatedAtUtc: new Date().toISOString(),
      };
      await store.upsertTrain(train);
      await store.appendAudit({
        userId: actor.id,
        userEmail: actor.email,
        role: actor.role,
        action: 'ADD_TRAIN',
        detail: `Added/updated train ${train.trainNo} (${train.fromCode} -> ${train.toCode})`,
      });
      return jsonRes(201, { train }, corsOrigin);
    }

    if (method === 'POST' && path === '/ops/trains/delay') {
      const body = parseBody(req.body);
      const trainNo = sanitizeText(String(body.trainNo ?? ''), 12);
      const delayMinutes = Math.max(0, Math.min(300, Number(body.delayMinutes ?? 0) || 0));
      if (!trainNo) return jsonRes(400, { error: 'trainNo is required.' }, corsOrigin);
      const updated = await store.setTrainDelay(trainNo, delayMinutes);
      await store.appendAudit({
        userId: actor.id,
        userEmail: actor.email,
        role: actor.role,
        action: 'INJECT_DELAY',
        detail: `Set delay for train ${trainNo} to +${delayMinutes}m`,
      });
      return jsonRes(200, { train: updated }, corsOrigin);
    }

    if (method === 'POST' && path === '/ops/alerts') {
      const body = parseBody(req.body);
      const alert: OpsAlertRecord = {
        id: sanitizeText(String(body.id ?? `ops-alt-${Date.now()}`), 48),
        journeyId: sanitizeText(String(body.journeyId ?? 'global'), 64),
        trainNo: sanitizeText(String(body.trainNo ?? ''), 12),
        badge: (body.badge as OpsAlertRecord['badge']) ?? 'INFO',
        title: sanitizeText(String(body.title ?? 'Ops alert'), 120),
        body: sanitizeText(String(body.body ?? ''), 300),
        status: 'open',
        createdAtUtc: new Date().toISOString(),
        updatedAtUtc: new Date().toISOString(),
      };
      await store.upsertAlert(alert);
      return jsonRes(201, { alert }, corsOrigin);
    }

    const alertPatch = path.match(/^\/ops\/alerts\/([^/]+)$/);
    if (method === 'PATCH' && alertPatch) {
      const id = decodeURIComponent(alertPatch[1]);
      const body = parseBody(req.body);
      const status = body.status as OpsAlertRecord['status'];
      if (!['open', 'acknowledged', 'resolved'].includes(status)) {
        return jsonRes(400, { error: 'Invalid alert status.' }, corsOrigin);
      }
      const updated = await store.updateAlertStatus(id, status);
      if (!updated) return jsonRes(404, { error: 'Alert not found.' }, corsOrigin);
      await store.appendAudit({
        userId: actor.id,
        userEmail: actor.email,
        role: actor.role,
        action: `ALERT_${status.toUpperCase()}`,
        detail: `Marked alert ${id} as ${status}`,
      });
      return jsonRes(200, { alert: updated }, corsOrigin);
    }
  }

  return null;
}
