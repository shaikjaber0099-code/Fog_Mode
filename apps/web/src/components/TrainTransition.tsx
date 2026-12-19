import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';

/**
 * Full-height "train passing through" curtain with glowing window-light strips.
 * Uses transform + opacity only for 60fps. Direction reverses when moving left.
 * Swaps to a simple 150ms fade under prefers-reduced-motion.
 */
export function TrainPassCurtain({
  triggerKey,
  direction,
  mobile,
}: {
  triggerKey: number;
  direction: 1 | -1;
  mobile: boolean;
}) {
  const reduced = useReducedMotion();

  if (triggerKey === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        key={triggerKey}
        aria-hidden="true"
        className="fm-train-curtain"
        initial={
          reduced
            ? { opacity: 0.25 }
            : mobile
              ? { y: direction > 0 ? '-110%' : '110%', opacity: 0.96 }
              : { x: direction > 0 ? '-118%' : '118%', skewX: direction > 0 ? -8 : 8, opacity: 0.98 }
        }
        animate={
          reduced
            ? { opacity: 0 }
            : mobile
              ? { y: direction > 0 ? '110%' : '-110%', opacity: [0.95, 1, 0.92] }
              : {
                  x: direction > 0 ? '118%' : '-118%',
                  skewX: direction > 0 ? -8 : 8,
                  opacity: [0.92, 1, 0.92],
                }
        }
        transition={{
          duration: reduced ? 0.15 : 0.6,
          ease: [0.45, 0.05, 0.55, 0.95],
        }}
      >
        <div className="fm-train-windows">
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className="fm-window-strip" />
          ))}
        </div>
        <div className="fm-train-stripe" />
        <div className="fm-train-windows fm-train-windows-lower">
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className="fm-window-strip" />
          ))}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Thin progress bar gliding under the top bar on route changes like a moving train.
 */
export function RouteProgressBar({ triggerKey }: { triggerKey: number }) {
  const reduced = useReducedMotion();
  if (triggerKey === 0) return null;

  return (
    <div className="fm-route-progress" aria-hidden="true">
      <motion.span
        key={triggerKey}
        initial={{ x: '-100%', opacity: 1 }}
        animate={{ x: '260%', opacity: [1, 1, 0] }}
        transition={{ duration: reduced ? 0.15 : 0.58, ease: [0.35, 0.1, 0.25, 1] }}
      />
    </div>
  );
}

/**
 * Coach-arrival stagger wrapper for panels inside each page.
 * Slides translateX(24px -> 0) on desktop, translateY(18px -> 0) on mobile,
 * with 60ms stagger per coach index. Falls back to 150ms fade on reduced motion.
 */
export function CoachPanel({
  index,
  mobile = false,
  className = '',
  children,
}: {
  index: number;
  mobile?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={
        reduced
          ? { opacity: 0 }
          : mobile
            ? { opacity: 0, y: 18 }
            : { opacity: 0, x: 24 }
      }
      animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0, y: 0 }}
      transition={
        reduced
          ? { duration: 0.15 }
          : {
              duration: 0.36,
              delay: index * 0.06,
              ease: [0.22, 1, 0.36, 1],
            }
      }
    >
      {children}
    </motion.div>
  );
}

/**
 * Shared layoutId active tab indicator shaped like a sleek train head + short wagon trail
 * sliding along a track line underneath the tabs.
 */
export function NavTrainIndicator({ layoutId = 'nav-train-track' }: { layoutId?: string }) {
  const reduced = useReducedMotion();

  return (
    <motion.span
      layoutId={layoutId}
      aria-hidden="true"
      className="fm-nav-train"
      transition={
        reduced
          ? { duration: 0.15 }
          : { type: 'spring', stiffness: 420, damping: 32 }
      }
    >
      <span className="fm-nav-wagon" />
      <span className="fm-nav-wagon" />
      <span className="fm-nav-loco" />
    </motion.span>
  );
}
