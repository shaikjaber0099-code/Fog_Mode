import { useCallback, useMemo } from 'react';
import { useFogMode } from '../../context/FogModeContext';
import type { HeroSpeed } from '../../screens/LiveScreen';

export type JourneyLifecycleState = 'IDLE' | 'READY' | 'RUNNING' | 'PAUSED' | 'FINISHED';

export type PlaybackSpeedOption = 1 | 4 | 10;

export function deriveLifecycleState(params: {
  hasJourney: boolean;
  elapsed: number;
  maxElapsed: number;
  paused: boolean;
}): JourneyLifecycleState {
  if (!params.hasJourney) return 'IDLE';
  if (params.elapsed >= params.maxElapsed) return 'FINISHED';
  if (!params.paused) return 'RUNNING';
  if (params.elapsed === 0) return 'READY';
  return 'PAUSED';
}

function toHeroSpeed(option: PlaybackSpeedOption): HeroSpeed {
  if (option === 10) return 8;
  if (option === 4) return 3;
  return 1;
}

function fromHeroSpeed(speed: HeroSpeed): PlaybackSpeedOption {
  if (speed >= 8) return 10;
  if (speed >= 3) return 4;
  return 1;
}

export function useJourneyLifecycle() {
  const {
    trips,
    elapsed,
    maxElapsed,
    paused,
    speed,
    restart,
    seekElapsed,
    setSimSpeed,
    setSimPaused,
    toast,
  } = useFogMode();

  const hasJourney = trips.length > 0;
  const state = useMemo(
    () => deriveLifecycleState({ hasJourney, elapsed, maxElapsed, paused }),
    [hasJourney, elapsed, maxElapsed, paused],
  );

  const playbackSpeed = fromHeroSpeed(speed);

  const startJourney = useCallback(() => {
    if (!hasJourney) return;
    if (elapsed >= maxElapsed) {
      seekElapsed(0);
    }
    setSimPaused(false);
    toast('Journey monitoring started (SIMULATED)');
  }, [hasJourney, elapsed, maxElapsed, seekElapsed, setSimPaused, toast]);

  const pauseJourney = useCallback(() => {
    setSimPaused(true);
    toast('Simulation paused');
  }, [setSimPaused, toast]);

  const toggleStartPause = useCallback(() => {
    if (state === 'RUNNING') {
      pauseJourney();
    } else {
      startJourney();
    }
  }, [state, pauseJourney, startJourney]);

  const resetJourney = useCallback(() => {
    restart();
    setSimPaused(true);
    toast('Journey reset to start');
  }, [restart, setSimPaused, toast]);

  const setPlaybackSpeed = useCallback(
    (option: PlaybackSpeedOption) => {
      setSimSpeed(toHeroSpeed(option));
      toast(`Simulation speed: ${option}×`);
    },
    [setSimSpeed, toast],
  );

  const scrubTo = useCallback(
    (nextElapsed: number) => {
      seekElapsed(nextElapsed);
    },
    [seekElapsed],
  );

  return {
    state,
    elapsed,
    maxElapsed,
    playbackSpeed,
    progressPct: maxElapsed > 0 ? Math.min(100, Math.round((elapsed / maxElapsed) * 100)) : 0,
    isIdle: state === 'IDLE',
    isReady: state === 'READY',
    isRunning: state === 'RUNNING',
    isPaused: state === 'PAUSED',
    isFinished: state === 'FINISHED',
    startJourney,
    pauseJourney,
    toggleStartPause,
    resetJourney,
    setPlaybackSpeed,
    scrubTo,
  };
}
