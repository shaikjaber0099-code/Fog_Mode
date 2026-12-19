import type { NetworkEventAlert } from './networkEvents.extra';

export const PLATFORM_BUFFER_MIN: number;
export const PLATFORM_ANNOUNCE_WINDOW_MIN: number;

export interface PlatformDisclosure {
  status: 'unknown' | 'announced';
  platform: string | null;
  assignedPlatform: string;
  minutesUntilAnnouncement: number;
  uncertaintyMinutes: number;
}

export interface PlatformSlotBlock {
  id: string;
  stationCode: string;
  trainNo: string;
  trainName: string;
  trainType: string;
  color: string;
  direction: 'up' | 'down';
  classes: string[];
  fromCode: string;
  toCode: string;
  platform: string;
  initialPlatform: string;
  platformChanged: boolean;
  disclosure: PlatformDisclosure;
  schedArr: number;
  schedDep: number;
  effArr: number;
  effDep: number;
  blockEnd: number;
  delayMin: number;
  outerHoldMin: number;
  conflict: boolean;
  blockingTrainNo: string | null;
  cancelled: boolean;
  isHeroFixed: boolean;
  isOrigin: boolean;
  isTerminating: boolean;
  source: string;
}

export interface PlatformSchedule {
  stationCode: string;
  platformIds: string[];
  slotsByPlatform: Record<string, PlatformSlotBlock[]>;
  allBlocks: PlatformSlotBlock[];
  conflicts: PlatformSlotBlock[];
  events: NetworkEventAlert[];
}

export interface PlatformSimOptions {
  nowMin?: number;
  denseNorthernFog?: boolean;
  heavyFogExtraMin?: number;
  forcedPlatformChange?: boolean;
  outerSignalHold?: boolean;
  cancelTrainB?: boolean;
  busyStationConflict?: boolean;
  heroTrainBNo?: string | null;
}

export function computeStopDelay(
  train: Record<string, unknown>,
  stop: Record<string, unknown>,
  station: Record<string, unknown>,
  simOpts?: PlatformSimOptions,
): { delayMin: number; cancelled: boolean; fogExtra: number };
export function getPlatformWalkMinutes(
  station: Record<string, unknown> | null | undefined,
  fromPf: string | null | undefined,
  toPf: string | null | undefined,
): number | null;
export function getPlatformDisclosure(
  assignedPlatform: string,
  arrivalMinOfDay: number,
  nowMinOfDay: number,
): PlatformDisclosure;
export function buildStationPlatformSchedule(
  station: Record<string, unknown>,
  trains: Array<Record<string, unknown>>,
  simOpts?: PlatformSimOptions,
): PlatformSchedule;
