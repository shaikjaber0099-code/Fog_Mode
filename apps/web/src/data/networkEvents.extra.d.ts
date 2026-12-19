export type NetworkEventType =
  | 'platform_change'
  | 'outer_hold'
  | 'diverted'
  | 'fog_slowdown'
  | 'cancelled';

export interface NetworkEventAlert {
  id: string;
  type: NetworkEventType;
  severity: 'info' | 'warning' | 'urgent';
  title: string;
  body: string;
  simMinutes: number;
  stationCode: string | null;
  trainNo: string | null;
  simulated: true;
  read: boolean;
}

export const NEW_EVENT_TEMPLATES: Record<NetworkEventType, (payload: Record<string, unknown>) => { title: string; body: string; severity: 'warning' | 'urgent' }>;
export function formatNetworkEventAlert(
  type: NetworkEventType,
  payload: Record<string, unknown>,
  nowMin: number,
  id?: string,
): NetworkEventAlert | null;
