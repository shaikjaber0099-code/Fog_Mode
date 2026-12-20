import { useEffect, useState } from 'react';
import { useAuth } from '../auth';

const STORAGE_PREFIX = 'fogv2_welcome_seen_';
const OPEN_EVENT = 'fog:open-welcome-overlay';

const STEPS = [
  {
    step: '01 / PROBLEM',
    title: 'Two trains. One tight interchange.',
    body: 'In winter fog, Train A creeps later every few stations. If its arrival overlaps with Train B’s departure and your platform walk, you miss the connection.',
  },
  {
    step: '02 / READING THE SCREEN',
    title: 'Watch spare minutes, confidence & platform window.',
    body: 'Spare minutes = Train B departure minus Train A ETA and platform-change time. Confidence reflects feed freshness and whether your platforms are known yet.',
  },
  {
    step: '03 / START',
    title: 'Press Start journey to run the simulation.',
    body: 'Nothing auto-starts in red. Pick your own route (or try the sample corridor), press Start journey, and watch Fog Mode warn you early with ranked backup seats.',
  },
];

export function openWelcomeOverlay() {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT));
}

export function HowItWorksButton() {
  return (
    <button
      type="button"
      onClick={openWelcomeOverlay}
      className="rounded border px-2.5 py-[3px] text-[10px] font-semibold tracking-[0.06em]"
      style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--ink)' }}
    >
      How it works
    </button>
  );
}

export function WelcomeOverlay() {
  const { session } = useAuth();
  const userId = session?.user?.id ?? 'guest';
  const storageKey = `${STORAGE_PREFIX}${userId}`;

  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    try {
      const seen = localStorage.getItem(storageKey);
      if (!seen) {
        setStepIdx(0);
        setOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  useEffect(() => {
    const onOpen = () => {
      setStepIdx(0);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  if (!open) return null;

  const current = STEPS[stepIdx] ?? STEPS[0];
  const isLast = stepIdx === STEPS.length - 1;

  const closeAndRemember = () => {
    try {
      localStorage.setItem(storageKey, '1');
    } catch {
      // ignore storage errors
    }
    setOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-overlay-title"
    >
      <div
        className="w-full max-w-md rounded border p-5"
        style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--ink)' }}
      >
        <div className="mb-3 flex items-center justify-between">
          <span
            className="rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider"
            style={{ borderColor: 'var(--line)', color: 'var(--mute)' }}
          >
            {current.step} · SIMULATED
          </span>
          <button
            type="button"
            onClick={closeAndRemember}
            className="text-xs font-medium underline"
            style={{ color: 'var(--mute)' }}
          >
            Skip
          </button>
        </div>

        <h2 id="welcome-overlay-title" className="mb-2 text-lg font-bold">
          {current.title}
        </h2>
        <p className="mb-4 text-sm leading-relaxed" style={{ color: 'var(--ink-2)' }}>
          {current.body}
        </p>

        <div className="mb-4 flex gap-1.5">
          {STEPS.map((s, i) => (
            <span
              key={s.step}
              className="h-1 flex-1 rounded"
              style={{
                background: i <= stepIdx ? 'var(--accent, #0b3d91)' : 'var(--line)',
              }}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="fm-btn disabled:opacity-40"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => {
              if (isLast) closeAndRemember();
              else setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
            }}
            className="fm-btn go"
          >
            {isLast ? 'Got it' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
