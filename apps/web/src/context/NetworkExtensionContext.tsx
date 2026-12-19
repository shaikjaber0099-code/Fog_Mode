import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { DEMO_JOURNEY_ID, SEED_STATIONS, SEED_TRAINS } from '@fog-mode/shared';
import { STATION_DIRECTORY } from '../data/stations';
import { createSimulatedRailDataSource, type RailDataSource } from '../data/registry';
import type { PlatformSimOptions } from '../data/platforms.extra';
import type { NetworkEventAlert } from '../data/networkEvents.extra';
import { useFogMode } from './FogModeContext';

const STORAGE_PREFIX = 'fogv2_network_prefs';

export interface NetworkControlState {
  extraSeed: number;
  denseNorthernFog: boolean;
  heavyFogExtraMin: number;
  forcedPlatformChange: boolean;
  outerSignalHold: boolean;
  cancelTrainB: boolean;
  busyStationConflict: boolean;
  timeOffsetMin: number;
}

const DEFAULT_CONTROLS: NetworkControlState = {
  extraSeed: 20261219,
  denseNorthernFog: false,
  heavyFogExtraMin: 0,
  forcedPlatformChange: false,
  outerSignalHold: false,
  cancelTrainB: false,
  busyStationConflict: false,
  timeOffsetMin: 0,
};

function loadControls(): NetworkControlState {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX);
    if (!raw) return DEFAULT_CONTROLS;
    return { ...DEFAULT_CONTROLS, ...(JSON.parse(raw) as Partial<NetworkControlState>) };
  } catch {
    return DEFAULT_CONTROLS;
  }
}

interface NetworkExtensionContextValue {
  dataSource: RailDataSource;
  controls: NetworkControlState;
  updateControls: (patch: Partial<NetworkControlState>) => void;
  resetControls: () => void;
  shuffleExtraDay: () => void;
  effectiveNowMin: number;
  simOpts: PlatformSimOptions;
  isHeroJourney: boolean;
  extraAlerts: NetworkEventAlert[];
}

const NetworkExtensionContext = createContext<NetworkExtensionContextValue | null>(null);

export function NetworkExtensionProvider({ children }: { children: ReactNode }) {
  const { journey, snap, toast } = useFogMode();
  const [controls, setControls] = useState<NetworkControlState>(() => loadControls());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFIX, JSON.stringify(controls));
    } catch {
      // Ignore quota errors
    }
  }, [controls]);

  const dataSource = useMemo(() => {
    // Combine existing SEED_STATIONS + STATION_DIRECTORY so ALL existing entries win on collision
    const combinedExistingStations = [
      ...SEED_STATIONS.map((s) => ({
        ...s,
        lat: s.coords.lat,
        lng: s.coords.lng,
      })),
      ...STATION_DIRECTORY.map((d) => ({
        ...d,
        coords: { lat: d.lat, lng: d.lng },
      })),
    ];

    return createSimulatedRailDataSource(
      {
        stations: combinedExistingStations as unknown as Array<Record<string, unknown>>,
        trains: SEED_TRAINS as unknown as Array<Record<string, unknown>>,
      },
      { seed: controls.extraSeed },
    );
  }, [controls.extraSeed]);

  const isHeroJourney = journey.id === DEMO_JOURNEY_ID;

  // All times follow the existing simulated clock plus optional Jump to time offset
  const effectiveNowMin = ((snap.simMin + controls.timeOffsetMin) % 1440 + 1440) % 1440;

  const simOpts = useMemo<PlatformSimOptions>(
    () => ({
      nowMin: effectiveNowMin,
      denseNorthernFog: controls.denseNorthernFog,
      heavyFogExtraMin: controls.heavyFogExtraMin,
      forcedPlatformChange: controls.forcedPlatformChange,
      outerSignalHold: controls.outerSignalHold,
      cancelTrainB: controls.cancelTrainB,
      busyStationConflict: controls.busyStationConflict,
      heroTrainBNo: journey.trainB.trainNo,
    }),
    [effectiveNowMin, controls, journey.trainB.trainNo],
  );

  // Collect new event-type alerts from the active interchange + high-fog hubs when toggles are active
  const extraAlerts = useMemo<NetworkEventAlert[]>(() => {
    const anyActive =
      controls.denseNorthernFog ||
      controls.heavyFogExtraMin > 0 ||
      controls.forcedPlatformChange ||
      controls.outerSignalHold ||
      controls.cancelTrainB ||
      controls.busyStationConflict;
    if (!anyActive) return [];

    const codes = Array.from(
      new Set([
        journey.interchangeCode,
        ...(controls.denseNorthernFog ? ['NDLS', 'CNB'] : []),
      ]),
    );
    const out: NetworkEventAlert[] = [];
    const seen = new Set<string>();
    for (const code of codes) {
      const sched = dataSource.getPlatformSchedule(code, simOpts);
      if (!sched) continue;
      for (const evt of sched.events) {
        if (seen.has(evt.id)) continue;
        seen.add(evt.id);
        out.push(evt);
        if (out.length >= 12) return out;
      }
    }
    return out;
  }, [dataSource, journey.interchangeCode, simOpts, controls]);

  const updateControls = useCallback((patch: Partial<NetworkControlState>) => {
    setControls((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetControls = useCallback(() => {
    setControls(DEFAULT_CONTROLS);
    toast('Network simulation controls reset');
  }, [toast]);

  const shuffleExtraDay = useCallback(() => {
    const nextSeed = Math.floor(Date.now() % 9000000) + 100000;
    setControls((prev) => ({ ...prev, extraSeed: nextSeed }));
    toast(`Shuffled extra-network day (seed ${nextSeed}) — hero demo unchanged`);
  }, [toast]);

  const value = useMemo<NetworkExtensionContextValue>(
    () => ({
      dataSource,
      controls,
      updateControls,
      resetControls,
      shuffleExtraDay,
      effectiveNowMin,
      simOpts,
      isHeroJourney,
      extraAlerts,
    }),
    [
      dataSource,
      controls,
      updateControls,
      resetControls,
      shuffleExtraDay,
      effectiveNowMin,
      simOpts,
      isHeroJourney,
      extraAlerts,
    ],
  );

  return (
    <NetworkExtensionContext.Provider value={value}>
      {children}
    </NetworkExtensionContext.Provider>
  );
}

export function useNetworkExtension() {
  const ctx = useContext(NetworkExtensionContext);
  if (!ctx) throw new Error('useNetworkExtension must be used inside NetworkExtensionProvider');
  return ctx;
}
