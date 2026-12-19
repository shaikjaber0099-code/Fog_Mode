import type { ExtraEdge, ExtraStation } from './network.extra';
import type { PlatformSchedule, PlatformSimOptions, PlatformSlotBlock } from './platforms.extra';
import type { ExtraTrain, ExtraTrainStop } from './trains.extra';

export interface MergedStation extends Omit<ExtraStation, 'source'> {
  source: 'existing' | 'simulated';
}

export interface MergedRegistry {
  stations: MergedStation[];
  stationByCode: Map<string, MergedStation>;
  trains: ExtraTrain[];
  trainByNumber: Map<string, ExtraTrain>;
  edges: ExtraEdge[];
  adjacency: Map<string, Array<{ to: string; distanceKm: number; minutes: number }>>;
  skippedCollisions: { stations: string[]; trains: string[] };
}

export interface ShortestRoute {
  path: string[];
  totalMinutes: number;
  totalDistanceKm: number;
}

export interface ConnectingRouteOption {
  interchangeCode: string;
  trainA: ExtraTrain;
  trainB: ExtraTrain;
  legAFrom: ExtraTrainStop;
  legAHub: ExtraTrainStop;
  legBHub: ExtraTrainStop;
  legBTo: ExtraTrainStop;
  waitMinutes: number;
  totalMinutes: number;
}

export interface RouteSearchResult {
  shortestPath: ShortestRoute | null;
  suggestedInterchange: string | null;
  direct: Array<{
    train: ExtraTrain;
    fromStop: ExtraTrainStop;
    toStop: ExtraTrainStop;
    durationMin: number;
  }>;
  oneChange: ConnectingRouteOption[];
}

export interface TrainPositionStop extends ExtraTrainStop {
  stationName: string;
  lat: number;
  lng: number;
  fogSensitivity: number;
  delayMin: number;
  fogExtra: number;
  cancelled: boolean;
  expectedArrMin: number;
  expectedDepMin: number;
  expectedArrAbs: number;
  expectedDepAbs: number;
}

export interface TrainPositionResult {
  train: ExtraTrain;
  stops: TrainPositionStop[];
  progress: number;
  currentPos: [number, number];
  currentStop: TrainPositionStop;
  nextStop: TrainPositionStop;
  currentDelayMin: number;
}

export interface RailDataSource {
  mode: 'simulated';
  registry: MergedRegistry;
  getStations(): MergedStation[];
  getStation(code: string): MergedStation | null;
  getPlatformSchedule(code: string, simOpts?: PlatformSimOptions): PlatformSchedule | null;
  getTrainsAt(code: string, timeMin: number, simOpts?: PlatformSimOptions): PlatformSlotBlock[];
  getArrivals(code: string, windowMin?: number, simOpts?: PlatformSimOptions): PlatformSlotBlock[];
  getDepartures(code: string, windowMin?: number, simOpts?: PlatformSimOptions): PlatformSlotBlock[];
  getRoutes(fromCode: string, toCode: string): RouteSearchResult;
  getTrain(number: string): ExtraTrain | null;
  getTrainPosition(number: string, timeMin: number, simOpts?: PlatformSimOptions): TrainPositionResult | null;
}

export function mergeNetwork(
  existing?: { stations?: Array<Record<string, unknown>>; trains?: Array<Record<string, unknown>>; edges?: ExtraEdge[] },
  extras?: { stations?: ExtraStation[]; trains?: ExtraTrain[]; edges?: ExtraEdge[] },
): MergedRegistry;
export function findShortestRoute(registry: MergedRegistry, fromCode: string, toCode: string): ShortestRoute | null;
export function findConnectingRoutes(registry: MergedRegistry, fromCode: string, toCode: string): RouteSearchResult;
export function createSimulatedRailDataSource(
  existingData: { stations?: Array<Record<string, unknown>>; trains?: Array<Record<string, unknown>>; edges?: ExtraEdge[] },
  options?: { seed?: number },
): RailDataSource;
