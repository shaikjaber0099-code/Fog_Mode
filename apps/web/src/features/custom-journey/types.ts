import type { SeatClassCode } from '../backup-seat-finder/types';

export interface CustomStationEntry {
  code: string;
  name: string;
  lat: number;
  lng: number;
}

export interface CustomTrainStop {
  code: string;
  arr: string; // HH:mm IST
  dep: string; // HH:mm IST
  dayOffset?: number;
}

export interface CustomTrainEntry {
  trainNo: string;
  name: string;
  daysOfRun: string[];
  stops: CustomTrainStop[];
}

export interface TrainBetweenOption {
  trainNo: string;
  name: string;
  fromCode: string;
  toCode: string;
  dep: string; // HH:mm IST
  arr: string; // HH:mm IST
  dayShift: number;
  estimated: boolean;
}

export interface CustomJourneyConfig {
  id: string;
  fromCode: string;
  changeCode: string;
  toCode: string;
  trainANo: string;
  trainAName: string;
  trainADep: string;
  trainAArr: string;
  trainBNo: string;
  trainBName: string;
  trainBDep: string;
  trainBArr: string;
  date: string; // YYYY-MM-DD
  preferredClass: SeatClassCode;
  passengers: number;
  estimatedTimings: boolean;
  label: string;
}

export interface JourneyProvider {
  mode: 'mock' | 'api';
  getTrainsBetween(fromCode: string, toCode: string, date: string): Promise<TrainBetweenOption[]>;
}
