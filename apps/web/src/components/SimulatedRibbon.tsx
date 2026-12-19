import { FlaskConical } from 'lucide-react';
import type { SimSpeed } from '@fog-mode/shared';

interface SimulatedRibbonProps {
  visible: boolean;
  scenario?: string;
  speed?: SimSpeed;
  onOpenDemo?: () => void;
}

export function SimulatedRibbon({ visible, scenario, speed, onOpenDemo }: SimulatedRibbonProps) {
  if (!visible) return null;

  return (
    <div
      className="sim-ribbon sticky top-0 z-30 flex items-center justify-between border-b border-[#E8A317]/35 bg-mist/95 px-3 py-1.5 text-xs backdrop-blur-md"
      role="status"
      aria-label="Simulated data mode active"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#E8A317] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0E1B2C]">
          <FlaskConical className="h-3 w-3" />
          SIMULATED
        </span>
        <span className="truncate text-[11px] font-medium text-ink">
          Not official live railway data
          {scenario ? ` · ${scenario.replace(/_/g, ' ')}` : ''}
          {speed ? ` (${speed}x)` : ''}
        </span>
      </div>
      {onOpenDemo && (
        <button
          type="button"
          onClick={onOpenDemo}
          className="ml-2 shrink-0 rounded px-2 py-0.5 font-mono text-[11px] font-semibold text-[#8C5F00] underline-offset-2 hover:underline dark:text-[#FFD166]"
        >
          Controls
        </button>
      )}
    </div>
  );
}
