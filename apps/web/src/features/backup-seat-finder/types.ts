export type SeatClassCode = 'SL' | '3A' | '3E' | '2A' | '1A' | 'CC' | 'EC' | '2S' | 'GN';

export type SeatStatus = 'AVAILABLE' | 'RAC' | 'WL' | 'REGRET';

export type ConfirmChance = 'high' | 'medium' | 'low' | 'none';

export interface ClassAvailabilityInfo {
  status: SeatStatus;
  seats: number; // Confirmed seats for AVAILABLE, RAC position count for RAC, 0 otherwise
  wlPos: number | null; // Waitlist position if status === 'WL'
  confirmChance: ConfirmChance;
}

export interface TrainAvailability {
  trainNo: string;
  name: string;
  dep: string; // HH:MM IST
  arr: string; // HH:MM IST
  delayVsPlanMin: number;
  classes: Partial<Record<SeatClassCode, ClassAvailabilityInfo>>;
  fetchedAt: string; // ISO UTC
  source: 'mock' | 'api';
  runningDays?: string[]; // e.g. ['Mon','Tue',...]
  chartPrepared?: boolean;
  stale?: boolean;
  errorNote?: string;
}

export interface RankedClassOption {
  cls: SeatClassCode;
  info: ClassAvailabilityInfo;
  isStarred: boolean;
  isPreferred: boolean;
  fitsPassengers: boolean;
  availabilityScore: number;
}

export interface RankedBackupTrain {
  availability: TrainAvailability;
  score: number;
  isBestBackup: boolean;
  bestClass: SeatClassCode | null;
  suggestedClass: SeatClassCode | null;
  preferredClassFull: boolean;
  rankedClasses: RankedClassOption[];
  hasConfirmedForPassengers: boolean;
  hasRacOrWl: boolean;
}

export interface FallbackStep {
  step: number;
  label: string;
  detail: string;
  kind: 'same_train_class' | 'next_train' | 'tatkal' | 'general' | 'road';
}

export type BackupAlertKind = 'seats' | 'rac_wl_only' | 'none';

export const CLASS_ORDER: SeatClassCode[] = ['1A', '2A', '3A', '3E', 'EC', 'CC', 'SL', '2S', 'GN'];
