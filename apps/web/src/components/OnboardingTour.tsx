import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useFogMode } from '../context/FogModeContext';

const STEPS = [
  {
    title: 'Your train is late. Your connection isn’t waiting.',
    body: 'Fog Mode watches your first train, measures platform-change uncertainty, and warns you early — before the rush.',
    badge: 'WELCOME',
  },
  {
    title: 'How Fog Mode works',
    body: 'Enter both trains → we track delay and staleness → we compute three buffers (best / likely / cautious) → we alert you only when it matters.',
    badge: '3 SIMPLE STEPS',
  },
  {
    title: 'What the signal colors mean',
    body: 'Green SAFE means comfortable margin. Amber AT RISK warns early while you still have options. Red CRITICAL means act now or rebook.',
    badge: 'SIGNAL LAMPS',
  },
  {
    title: 'Ready for departure?',
    body: 'Explore the live simulated demo right away or enter your own two-leg train journey in under 60 seconds.',
    badge: 'ALL ABOARD',
  },
];

export function OnboardingTour() {
  const { onboardingDone, completeOnboarding, startGuidedDemo } = useFogMode();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);

  if (onboardingDone) return null;

  const current = STEPS[step];

  function go(next: number) {
    setDir(next > step ? 1 : -1);
    setStep(next);
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4"
      style={{ background: '#0E1B2C', color: '#F4EBD0' }}
      role="dialog"
      aria-modal="true"
      aria-label="Fog Mode onboarding tour"
    >
      <div className="w-full max-w-[460px] rounded-2xl border border-white/15 bg-[#132236] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#E8A317] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#1b1400]">
            {current.badge} · SIMULATED
          </span>
          <button
            type="button"
            onClick={() => completeOnboarding(false)}
            className="text-xs font-medium text-slate-300 underline-offset-2 hover:text-white hover:underline"
          >
            Skip tour
          </button>
        </div>

        {/* Train-track progress line */}
        <div className="relative mb-6 flex items-center justify-between">
          <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-white/20" />
          <motion.div
            className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-[#E8A317]"
            animate={{ width: `${(step / (STEPS.length - 1)) * 100}%` }}
            transition={{ duration: reduced ? 0.15 : 0.4, ease: 'easeOut' }}
          />
          {STEPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => go(idx)}
              aria-label={`Go to onboarding step ${idx + 1}`}
              className="relative z-10 h-4 w-4 rounded-full border-2 transition"
              style={{
                borderColor: idx <= step ? '#E8A317' : '#64748b',
                background: idx === step ? '#F4EBD0' : idx < step ? '#E8A317' : '#0E1B2C',
              }}
            />
          ))}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: dir > 0 ? 28 : -28 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: dir > 0 ? -28 : 28 }}
            transition={{ duration: reduced ? 0.15 : 0.28 }}
            className="min-h-[168px]"
          >
            <h2
              className="font-bold leading-tight text-white"
              style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: '34px' }}
            >
              {current.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">{current.body}</p>

            {step === 2 && (
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-[#1F9D63] px-3 py-1 font-mono text-xs font-bold text-white">
                  SAFE
                </span>
                <span className="rounded-full bg-[#E8A317] px-3 py-1 font-mono text-xs font-bold text-[#1b1400]">
                  AT RISK
                </span>
                <span className="rounded-full bg-[#D64045] px-3 py-1 font-mono text-xs font-bold text-white">
                  CRITICAL
                </span>
                <span className="rounded-full bg-[#7A8499] px-3 py-1 font-mono text-xs font-bold text-white">
                  INSUFFICIENT
                </span>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => go(Math.max(0, step - 1))}
            className="rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-30"
          >
            Back
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => go(step + 1)}
              className="rounded-lg bg-[#2F6FDE] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
            >
              Next →
            </button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  completeOnboarding(false);
                  navigate('/trip/new');
                }}
                className="rounded-lg border border-white/25 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
              >
                Add my trip
              </button>
              <button
                type="button"
                onClick={() => {
                  completeOnboarding(true);
                  navigate('/');
                }}
                className="rounded-lg bg-[#E8A317] px-3.5 py-2 text-xs font-bold text-[#1b1400]"
              >
                Try the demo
              </button>
              <button
                type="button"
                onClick={() => startGuidedDemo((p) => navigate(p))}
                className="rounded-lg bg-[#1F9D63] px-3.5 py-2 text-xs font-semibold text-white"
              >
                60s Guided demo
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
