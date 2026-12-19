export type ExtraTrainType =
  | 'Vande Bharat'
  | 'Superfast'
  | 'Express'
  | 'Intercity'
  | 'Passenger'
  | 'Freight';

export interface ExtraTrainStop {
  stationCode: string;
  arrivalMin: number;
  departureMin: number;
  arrivalAbsMin: number;
  departureAbsMin: number;
  dayOffset: number;
  haltMin: number;
  distanceKm: number;
  baseDelayMin: number;
  isOrigin: boolean;
  isTerminating: boolean;
  platform: string | null;
}

export interface ExtraTrain {
  number: string;
  name: string;
  type: ExtraTrainType;
  direction: 'up' | 'down';
  fromCode: string;
  toCode: string;
  daysOfRun: string[];
  classes: string[];
  color: string;
  stops: ExtraTrainStop[];
  totalDistanceKm: number;
  totalDurationMin: number;
  source: 'simulated';
}

export const DEFAULT_EXTRA_SEED: number;
export function createSeededRng(seed?: number): () => number;
export function generateExtraTrains(seed?: number): ExtraTrain[];
export const EXTRA_TRAINS: ExtraTrain[];
