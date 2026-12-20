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

const LOCAL_KEY = 'fogv2_ops_store';
type Listener = () => void;
const listeners = new Set<Listener>();

function readLocal(): OpsSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) {
      return { trains: [], journeys: [], alerts: [], auditLogs: [], storeMode: 'mock' };
    }
    return JSON.parse(raw) as OpsSnapshot;
  } catch {
    return { trains: [], journeys: [], alerts: [], auditLogs: [], storeMode: 'mock' };
  }
}

function writeLocal(snap: OpsSnapshot): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(snap));
  } catch {
    // Ignore quota errors
  }
  listeners.forEach((fn) => fn());
}

async function apiOps(path: string, init?: RequestInit): Promise<Response | null> {
  try {
    const res = await fetch(`/api${path}`, {
      credentials: 'include',
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    const ct = res.headers.get('content-type') ?? '';
    if (res.status === 404 || !ct.includes('application/json')) return null;
    return res;
  } catch {
    return null;
  }
}

export const opsStore = {
  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  getLocalSnapshot(): OpsSnapshot {
    return readLocal();
  },

  async registerPassengerJourney(payload: {
    userId: string;
    userName: string;
    userEmail: string;
    journey: Journey;
    evaluation: RiskEvaluation;
  }): Promise<void> {
    const local = readLocal();
    const rec: OpsJourneyRecord = {
      id: `${payload.userId}:${payload.journey.id}`,
      userId: payload.userId,
      userName: payload.userName,
      userEmail: payload.userEmail,
      journey: payload.journey,
      evaluation: payload.evaluation,
      updatedAtUtc: new Date().toISOString(),
    };
    const nextJourneys = [rec, ...local.journeys.filter((j) => j.id !== rec.id)].slice(0, 50);
    // Also mirror CRITICAL / AT_RISK status into ops alerts if not already present
    const nextAlerts = [...local.alerts];
    if (payload.evaluation.status === 'CRITICAL' || payload.evaluation.status === 'AT_RISK') {
      const alertId = `ops-${rec.id}-${payload.evaluation.status}`;
      if (!nextAlerts.some((a) => a.id === alertId)) {
        nextAlerts.unshift({
          id: alertId,
          journeyId: payload.journey.id,
          trainNo: payload.journey.trainA.trainNo,
          badge: payload.evaluation.status === 'CRITICAL' ? 'CRITICAL' : 'ALTERNATIVE',
          title: `${payload.evaluation.status}: ${payload.journey.trainA.trainNo} → ${payload.journey.trainB.trainNo}`,
          body: payload.evaluation.explanation,
          status: 'open',
          createdAtUtc: new Date().toISOString(),
          updatedAtUtc: new Date().toISOString(),
        });
      }
    }
    writeLocal({ ...local, journeys: nextJourneys, alerts: nextAlerts.slice(0, 100) });

    await apiOps('/ops/journeys', {
      method: 'POST',
      body: JSON.stringify({ journey: payload.journey, evaluation: payload.evaluation }),
    });
  },

  async getSnapshot(): Promise<OpsSnapshot> {
    const res = await apiOps('/ops/snapshot');
    if (res && res.ok) {
      const serverSnap = (await res.json()) as OpsSnapshot;
      const local = readLocal();
      // Merge server + local so static/offline updates also show cleanly
      const jMap = new Map<string, OpsJourneyRecord>();
      for (const j of local.journeys) jMap.set(j.id, j);
      for (const j of serverSnap.journeys) jMap.set(j.id, j);
      const tMap = new Map<string, OpsTrainRecord>();
      for (const t of local.trains) tMap.set(t.trainNo, t);
      for (const t of serverSnap.trains) tMap.set(t.trainNo, t);
      return {
        trains: Array.from(tMap.values()),
        journeys: Array.from(jMap.values()),
        alerts: serverSnap.alerts.length > 0 ? serverSnap.alerts : local.alerts,
        auditLogs: serverSnap.auditLogs.length > 0 ? serverSnap.auditLogs : local.auditLogs,
        storeMode: serverSnap.storeMode,
      };
    }
    return readLocal();
  },

  async addTrain(
    train: Omit<OpsTrainRecord, 'source' | 'updatedAtUtc'>,
    actor: { id: string; email: string; role: 'passenger' | 'admin' },
  ): Promise<OpsTrainRecord> {
    const rec: OpsTrainRecord = {
      ...train,
      source: 'admin',
      updatedAtUtc: new Date().toISOString(),
    };
    const local = readLocal();
    const trains = [rec, ...local.trains.filter((t) => t.trainNo !== rec.trainNo)];
    const auditLogs: OpsAuditLog[] = [
      {
        id: `aud-${Date.now().toString(36)}`,
        userId: actor.id,
        userEmail: actor.email,
        role: actor.role,
        action: 'ADD_TRAIN',
        detail: `Added train ${rec.trainNo} (${rec.fromCode} -> ${rec.toCode})`,
        atUtc: new Date().toISOString(),
      },
      ...local.auditLogs,
    ];
    writeLocal({ ...local, trains, auditLogs });
    await apiOps('/ops/trains', { method: 'POST', body: JSON.stringify(rec) });
    return rec;
  },

  async injectTrainDelay(
    trainNo: string,
    delayMinutes: number,
    actor: { id: string; email: string; role: 'passenger' | 'admin' },
  ): Promise<void> {
    const local = readLocal();
    const existing = local.trains.find((t) => t.trainNo === trainNo);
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
    const trains = [updated, ...local.trains.filter((t) => t.trainNo !== trainNo)];
    const auditLogs: OpsAuditLog[] = [
      {
        id: `aud-${Date.now().toString(36)}`,
        userId: actor.id,
        userEmail: actor.email,
        role: actor.role,
        action: 'INJECT_DELAY',
        detail: `Injected +${delayMinutes}m delay on train ${trainNo}`,
        atUtc: new Date().toISOString(),
      },
      ...local.auditLogs,
    ];
    writeLocal({ ...local, trains, auditLogs });
    await apiOps('/ops/trains/delay', {
      method: 'POST',
      body: JSON.stringify({ trainNo, delayMinutes }),
    });
  },

  async updateAlertStatus(
    id: string,
    status: OpsAlertRecord['status'],
    actor: { id: string; email: string; role: 'passenger' | 'admin' },
  ): Promise<void> {
    const local = readLocal();
    const alerts = local.alerts.map((a) =>
      a.id === id ? { ...a, status, updatedAtUtc: new Date().toISOString() } : a,
    );
    const auditLogs: OpsAuditLog[] = [
      {
        id: `aud-${Date.now().toString(36)}`,
        userId: actor.id,
        userEmail: actor.email,
        role: actor.role,
        action: `ALERT_${status.toUpperCase()}`,
        detail: `Alert ${id} marked ${status}`,
        atUtc: new Date().toISOString(),
      },
      ...local.auditLogs,
    ];
    writeLocal({ ...local, alerts, auditLogs });
    await apiOps(`/ops/alerts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async appendAudit(entry: Omit<OpsAuditLog, 'id' | 'atUtc'>): Promise<void> {
    const local = readLocal();
    const rec: OpsAuditLog = {
      id: `aud-${Date.now().toString(36)}`,
      atUtc: new Date().toISOString(),
      ...entry,
    };
    writeLocal({ ...local, auditLogs: [rec, ...local.auditLogs].slice(0, 200) });
  },
};
