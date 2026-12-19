export interface ExtraStation {
  code: string;
  name: string;
  city: string;
  state: string;
  zone: 'South' | 'Central' | 'North';
  lat: number;
  lng: number;
  platforms: number;
  platformList: string[];
  facilities: string[];
  walkingMatrix: Record<string, Record<string, number>>;
  fogSensitivity: number;
  winterDelayMultiplier: number;
  source: 'simulated';
}

export interface ExtraEdge {
  from: string;
  to: string;
  distanceKm: number;
  minutes: number;
}

export interface StationMetaSupplement {
  zone: 'South' | 'Central' | 'North';
  fogSensitivity: number;
  facilities: string[];
  walkingMatrix: Record<string, Record<string, number>>;
}

export function buildWalkingMatrix(
  count: number,
  seedOffset?: number,
): Record<string, Record<string, number>>;
export const EXTRA_STATIONS: ExtraStation[];
export const STATION_META_SUPPLEMENTS: Record<string, StationMetaSupplement>;
export const EXTRA_EDGES: ExtraEdge[];
