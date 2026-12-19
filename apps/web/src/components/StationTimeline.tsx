import { Footprints, MapPin, Train } from 'lucide-react';
import {
  formatIstTime,
  STATION_BY_CODE,
  type Journey,
  type RiskEvaluation,
} from '@fog-mode/shared';
import { STATUS_META } from './StatusBadge';

interface StationTimelineProps {
  journey: Journey;
  evaluation: RiskEvaluation;
}

export function StationTimeline({ journey, evaluation }: StationTimelineProps) {
  const from = STATION_BY_CODE[journey.trainA.fromCode];
  const interchange = STATION_BY_CODE[journey.interchangeCode];
  const to = STATION_BY_CODE[journey.trainB.toCode];
  const statusColor = STATUS_META[evaluation.status].color;

  return (
    <div className="space-y-0">
      {/* Leg 1 boarding */}
      <div className="flex gap-3.5">
        <div className="flex flex-col items-center">
          <span className="mt-1 h-3 w-3 rounded-full border-2 border-ink bg-surface" />
          <span className="my-1 w-[2px] flex-1" style={{ backgroundColor: statusColor }} />
        </div>
        <div className="flex-1 pb-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink">
                {from?.name ?? journey.trainA.fromCode}{' '}
                <span className="font-mono text-xs text-steel">({journey.trainA.fromCode})</span>
              </p>
              <p className="text-xs text-steel">
                {journey.trainA.trainName} · <span className="font-mono">{journey.trainA.trainNo}</span>
              </p>
            </div>
            <span className="font-mono text-sm font-semibold tabular text-ink">
              {formatIstTime(journey.trainA.scheduledDepartureUtc)}
            </span>
          </div>
          {evaluation.currentStationName && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-ink/5 px-2.5 py-0.5 text-[11px] font-medium text-ink">
              <Train className="h-3 w-3" style={{ color: statusColor }} />
              Near {evaluation.currentStationName}
              {evaluation.delayMinutes !== null && evaluation.delayMinutes > 1 && (
                <span className="font-mono font-semibold" style={{ color: statusColor }}>
                  · +{Math.round(evaluation.delayMinutes)}m
                </span>
              )}
            </p>
          )}
        </div>
      </div>

      {/* Interchange station */}
      <div className="flex gap-3.5">
        <div className="flex flex-col items-center">
          <span
            className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-white shadow-sm"
            style={{ backgroundColor: statusColor }}
          >
            <Footprints className="h-3.5 w-3.5" />
          </span>
          <span className="my-1 w-[2px] flex-1 border-l-2 border-dashed border-steel/40" />
        </div>
        <div className="flex-1 pb-4">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm font-bold text-ink">
              {interchange?.name ?? journey.interchangeCode}{' '}
              <span className="font-mono text-xs font-medium text-steel">
                ({journey.interchangeCode})
              </span>
            </p>
            <div className="text-right">
              <span className="font-mono text-xs text-steel line-through mr-1.5">
                {evaluation.delayMinutes && evaluation.delayMinutes > 2
                  ? formatIstTime(journey.trainA.scheduledArrivalUtc)
                  : ''}
              </span>
              <span className="font-mono text-sm font-bold tabular text-ink">
                {evaluation.estimatedArrivalUtc
                  ? formatIstTime(evaluation.estimatedArrivalUtc)
                  : '??:??'}
              </span>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-md border border-borderline bg-ink/[0.04] px-2 py-0.5 font-mono text-ink">
              Arr PF: <strong>{evaluation.trainAPlatform ?? 'Unknown'}</strong>
            </span>
            <span className="rounded-md border border-borderline bg-ink/[0.04] px-2 py-0.5 font-mono text-ink">
              Dep PF: <strong>{evaluation.trainBPlatform ?? 'Unknown'}</strong>
            </span>
            <span className="rounded-md bg-ink/[0.06] px-2 py-0.5 text-steel">
              Walk{' '}
              <strong className="font-mono text-ink">
                {Math.round(evaluation.transfer.minMinutes)}–{Math.round(evaluation.transfer.maxMinutes)}m
              </strong>{' '}
              ({evaluation.transfer.label})
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between text-xs text-steel">
            <span>
              {journey.trainB.trainName} · <span className="font-mono">{journey.trainB.trainNo}</span> departs
            </span>
            <span className="font-mono font-semibold tabular text-ink">
              {formatIstTime(journey.trainB.scheduledDepartureUtc)}
            </span>
          </div>
        </div>
      </div>

      {/* Destination */}
      <div className="flex gap-3.5">
        <div className="flex flex-col items-center">
          <span className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-surface">
            <MapPin className="h-3 w-3" />
          </span>
        </div>
        <div className="flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink">
                {to?.name ?? journey.trainB.toCode}{' '}
                <span className="font-mono text-xs text-steel">({journey.trainB.toCode})</span>
              </p>
              <p className="text-xs text-steel">Final destination · Next-day IST if crossed midnight</p>
            </div>
            <span className="font-mono text-sm font-semibold tabular text-ink">
              {formatIstTime(journey.trainB.scheduledArrivalUtc)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
