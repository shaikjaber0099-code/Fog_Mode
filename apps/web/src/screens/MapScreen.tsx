import type { Journey, RiskEvaluation } from '@fog-mode/shared';
import { LiveRouteMap } from '../components/LiveRouteMap';
import { StatusBadge } from '../components/StatusBadge';

interface MapScreenProps {
  journey: Journey;
  evaluation: RiskEvaluation;
  dark: boolean;
  onOpenAlternatives: () => void;
}

export function MapScreen({ journey, evaluation, dark, onOpenAlternatives }: MapScreenProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-board text-3xl font-bold uppercase tracking-wide text-ink">
            Live Corridor Map
          </h1>
          <p className="text-xs text-steel">
            {journey.trainA.fromCode} → {journey.interchangeCode} → {journey.trainB.toCode} · Fog overlay tracks uncertainty ({Math.round(evaluation.fogDensity * 100)}%).
          </p>
        </div>
        <StatusBadge status={evaluation.status} />
      </div>

      <LiveRouteMap journey={journey} evaluation={evaluation} dark={dark} height="64vh" />

      <div className="ticket-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="text-xs text-steel">
          <p className="font-semibold text-ink">
            Interchange walking circle: {Math.round(evaluation.transfer.minMinutes)}–{Math.round(evaluation.transfer.maxMinutes)}m ({evaluation.transfer.label})
          </p>
          <p className="mt-0.5">
            Toggle the layers button for OpenRailwayMap tracks, or cloud icon to inspect the base map without uncertainty haze.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAlternatives}
          className="min-h-[44px] rounded-xl bg-ink px-4 text-xs font-semibold text-surface hover:opacity-90"
        >
          View alternative trains
        </button>
      </div>
    </div>
  );
}
