import { ArrowRight, Play, ShieldCheck, TrainFront } from 'lucide-react';
import { motion } from 'framer-motion';

interface SplashScreenProps {
  onPlanJourney: () => void;
  onOpenHeroDemo: () => void;
}

/**
 * Screen 1: Splash and onboarding (PRD Section 6.1).
 * Fog drifts, a train silhouette passes, one headline, one primary action.
 */
export function SplashScreen({ onPlanJourney, onOpenHeroDemo }: SplashScreenProps) {
  return (
    <section className="relative flex min-h-[78vh] flex-col items-center justify-center overflow-hidden px-4 py-10 text-center">
      {/* Passing train silhouette along horizon track */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-10 overflow-hidden opacity-20 dark:opacity-30"
      >
        <div className="train-silhouette flex items-end gap-1.5 whitespace-nowrap">
          <div className="h-7 w-16 rounded-t-xl rounded-bl-sm bg-ink" />
          {[0, 1, 2, 3, 4].map((c) => (
            <div key={c} className="flex h-6 w-20 items-center justify-around rounded-t-md bg-ink px-2">
              <span className="h-2 w-2.5 rounded-[1px] bg-mist/70" />
              <span className="h-2 w-2.5 rounded-[1px] bg-mist/70" />
              <span className="h-2 w-2.5 rounded-[1px] bg-mist/70" />
            </div>
          ))}
        </div>
        <div className="h-[2px] w-full bg-ink/50" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 max-w-xl"
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-borderline bg-surface px-3.5 py-1 text-xs font-medium text-steel shadow-sm">
          <TrainFront className="h-3.5 w-3.5 text-ink" />
          AWS Winter Hacks · Train connection guardian
        </span>

        <h1 className="mt-6 font-board text-5xl font-bold uppercase leading-[0.95] tracking-tight text-ink sm:text-6xl">
          Never miss a connection in the fog.
        </h1>

        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-steel sm:text-base">
          Fog Mode watches your first train, measures platform-change uncertainty, and tells you at
          the exact moment it matters — with your next best train ready.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onPlanJourney}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-ink px-6 text-sm font-semibold text-surface shadow-lg transition hover:opacity-90 sm:w-auto"
          >
            Plan my journey
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenHeroDemo}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-borderline bg-surface px-6 text-sm font-semibold text-ink transition hover:bg-fog sm:w-auto"
          >
            <Play className="h-4 w-4 fill-current" />
            Watch live hero demo
          </button>
        </div>

        <div className="mt-8 inline-flex flex-wrap items-center justify-center gap-4 text-[11px] text-steel">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#1F9D63]" />
            Explainable rules, no fake ML
          </span>
          <span>·</span>
          <span>Fog density = 1 − confidence</span>
          <span>·</span>
          <span>SIMULATED live demo mode</span>
        </div>
      </motion.div>
    </section>
  );
}
