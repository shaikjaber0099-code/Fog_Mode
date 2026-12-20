import { useFogMode } from '../../context/FogModeContext';
import { useJourneyLifecycle, type PlaybackSpeedOption } from './journeyLifecycleStore';

const SPEED_OPTIONS: PlaybackSpeedOption[] = [1, 4, 10];

export function PlaybackControls() {
  const { simClockText } = useFogMode();
  const {
    state,
    elapsed,
    maxElapsed,
    playbackSpeed,
    isRunning,
    isFinished,
    toggleStartPause,
    resetJourney,
    setPlaybackSpeed,
    scrubTo,
  } = useJourneyLifecycle();

  return (
    <section className="fm-card" aria-label="Simulation playback controls">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="fm-heading mb-0">Playback</h3>
          <span
            className="rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase"
            style={{ borderColor: 'var(--line)', color: 'var(--mute)' }}
          >
            {state}
          </span>
        </div>
        <span className="font-mono text-xs tabular" style={{ color: 'var(--mute)' }}>
          {simClockText} IST · {elapsed}m / {maxElapsed}m
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={toggleStartPause}
          className={`fm-btn ${isRunning ? '' : 'go'}`}
        >
          {isRunning ? 'Pause' : isFinished ? 'Replay' : 'Start'}
        </button>

        <div className="flex items-center gap-1" role="group" aria-label="Simulation speed">
          {SPEED_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setPlaybackSpeed(opt)}
              className={`fm-btn px-2 py-1 font-mono text-xs ${playbackSpeed === opt ? 'on' : ''}`}
              aria-pressed={playbackSpeed === opt}
            >
              {opt}×
            </button>
          ))}
        </div>

        <button type="button" onClick={resetJourney} className="fm-btn">
          Reset
        </button>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <label htmlFor="fog-sim-scrubber" className="font-mono text-[11px]" style={{ color: 'var(--mute)' }}>
          TIMELINE
        </label>
        <input
          id="fog-sim-scrubber"
          type="range"
          min={0}
          max={maxElapsed}
          step={1}
          value={elapsed}
          onChange={(e) => scrubTo(Number(e.target.value))}
          className="h-1.5 flex-1 cursor-pointer accent-current"
          aria-label="Scrub simulation timeline"
        />
      </div>
    </section>
  );
}
