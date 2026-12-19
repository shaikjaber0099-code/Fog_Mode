import type { RiskStatus } from '@fog-mode/shared';

interface ConfidenceRingProps {
  confidence: number;
  fogDensity?: number;
  status?: RiskStatus;
  size?: number;
}

const CIRC = 163.4; // 2 * pi * 26

export function ConfidenceRing({ confidence }: ConfidenceRingProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(confidence)));
  const offset = CIRC * (1 - clamped / 100);

  return (
    <div
      className="relative ml-auto h-[62px] w-[62px] shrink-0"
      aria-label={`Confidence ${clamped} percent`}
    >
      <svg width="62" height="62" style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
        <circle cx="31" cy="31" r="26" fill="none" stroke="var(--line)" strokeWidth="6" />
        <circle
          cx="31"
          cy="31"
          r="26"
          fill="none"
          stroke="var(--st)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={CIRC}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 1s ease, stroke 0.8s ease' }}
        />
      </svg>
      <b
        className="absolute inset-0 grid place-items-center font-mono text-[15px] font-bold tabular"
        style={{ color: 'var(--ink)' }}
      >
        {clamped}
      </b>
      <small
        className="absolute inset-x-0 -bottom-[15px] text-center text-[9px] font-medium tracking-[0.1em]"
        style={{ color: 'var(--mute)' }}
      >
        CONFIDENCE
      </small>
    </div>
  );
}
