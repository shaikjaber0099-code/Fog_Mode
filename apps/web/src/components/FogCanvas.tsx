import { useEffect } from 'react';
import type { RiskStatus } from '@fog-mode/shared';

interface FogCanvasProps {
  fogDensity: number;
  status: RiskStatus;
  enabled?: boolean;
}

/**
 * Sets CSS custom property --fo on :root and renders the two parallax fog
 * layers from the reference prototype (opacity driven by 1 - confidence).
 */
export function FogCanvas({ fogDensity, status, enabled = true }: FogCanvasProps) {
  useEffect(() => {
    const raw = fogDensity + (status === 'INSUFFICIENT_DATA' ? 0.25 : 0);
    const fo = Math.min(0.82, Math.max(0.12, raw * 1.4));
    document.documentElement.style.setProperty('--fo', fo.toFixed(2));
  }, [fogDensity, status]);

  if (!enabled) return null;

  return (
    <div className="fog-ambient" aria-hidden="true">
      <i />
      <i />
    </div>
  );
}
