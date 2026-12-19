import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useFogMode } from '../context/FogModeContext';

const COACH_TIPS = [
  {
    title: 'Spare-minutes meter',
    body: 'Shows best (white dot), likely (dark dot), and cautious (grey dot) transfer buffer against the 0-minute miss line.',
  },
  {
    title: 'Confidence ring',
    body: 'When feed updates get stale or platforms turn unknown, confidence drops and the background fog thickens.',
  },
  {
    title: 'Next-trains button',
    body: 'Opens ranked backup trains from Vijayawada → Chennai, ready to jump into the simulated booking flow.',
  },
  {
    title: 'Demo Controls',
    body: 'Found on the Plan page — switch scenarios (Creeping delay, Recovery, Stale feed), adjust speed, or inject +10m delay.',
  },
];

/**
 * Non-blocking spotlight coach-mark strip shown once right after the intro tour.
 */
export function CoachMarks() {
  const { onboardingDone, coachMarksDone, completeCoachMarks } = useFogMode();
  const reduced = useReducedMotion();
  const [idx, setIdx] = useState(0);

  if (!onboardingDone || coachMarksDone) return null;

  const tip = COACH_TIPS[idx];

  return (
    <motion.aside
      role="status"
      aria-live="polite"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0.15 : 0.3 }}
      className="fixed bottom-[72px] left-1/2 z-[38] w-[min(460px,calc(100vw-24px))] -translate-x-1/2 rounded-2xl border p-4 shadow-2xl md:bottom-5"
      style={{
        background: '#0E1B2C',
        color: '#F4EBD0',
        borderColor: '#E8A317',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#E8A317]">
            Tip {idx + 1} of {COACH_TIPS.length} · Spotlight
          </span>
          <h4 className="mt-0.5 text-sm font-bold text-white">{tip.title}</h4>
          <p className="mt-1 text-xs leading-snug text-slate-300">{tip.body}</p>
        </div>
        <button
          type="button"
          onClick={completeCoachMarks}
          className="shrink-0 text-[11px] font-medium text-slate-400 hover:text-white"
        >
          Dismiss
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <div className="flex gap-1">
          {COACH_TIPS.map((_, i) => (
            <span
              key={i}
              className="h-1.5 w-4 rounded-full"
              style={{ background: i <= idx ? '#E8A317' : 'rgba(255,255,255,0.2)' }}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => (idx < COACH_TIPS.length - 1 ? setIdx(idx + 1) : completeCoachMarks())}
          className="rounded-lg bg-[#E8A317] px-3 py-1.5 text-xs font-bold text-[#1b1400]"
        >
          {idx < COACH_TIPS.length - 1 ? 'Next tip' : 'Got it'}
        </button>
      </div>
    </motion.aside>
  );
}
