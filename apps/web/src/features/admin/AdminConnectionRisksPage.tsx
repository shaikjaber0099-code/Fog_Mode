import { useMemo } from 'react';
import { formatSignedMinutes, type RiskStatus } from '@fog-mode/shared';
import { StatusBadge } from '../../components/StatusBadge';
import { useAdminOps } from './AdminContext';

const RISK_PRIORITY: Record<RiskStatus, number> = {
  CRITICAL: 0,
  AT_RISK: 1,
  INSUFFICIENT_DATA: 2,
  SAFE: 3,
};

export function AdminConnectionRisksPage() {
  const { snapshot } = useAdminOps();

  const sorted = useMemo(
    () =>
      [...snapshot.journeys].sort(
        (a, b) =>
          (RISK_PRIORITY[a.evaluation.status] ?? 9) - (RISK_PRIORITY[b.evaluation.status] ?? 9),
      ),
    [snapshot.journeys],
  );

  return (
    <div className="space-y-4">
      <div>
        <h1
          className="m-0 text-2xl font-bold text-white"
          style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '0.06em' }}
        >
          CONNECTION RISKS ({sorted.length})
        </h1>
        <p className="text-xs text-slate-400">
          Sorted by risk priority (CRITICAL → WARNING/AT RISK → INSUFFICIENT_DATA → SAFE) from existing risk engine
        </p>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#0E1B2C] p-6 text-xs text-slate-400">
          No passenger connections evaluated yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sorted.map((j) => (
            <div
              key={j.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0E1B2C] p-4"
            >
              <div className="min-w-[220px] flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={j.evaluation.status} size="sm" />
                  <span className="font-mono text-xs font-bold text-white">
                    {j.journey.trainA.trainNo} → {j.journey.interchangeCode} → {j.journey.trainB.trainNo}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-300">{j.evaluation.explanation}</p>
                <div className="mt-1 font-mono text-[10px] text-slate-400">
                  Passenger: {j.userName} ({j.userEmail}) · Confidence: {j.evaluation.confidence}%
                </div>
              </div>

              <div className="text-right font-mono">
                <div className="text-[10px] text-slate-400">LIKELY SPARE</div>
                <div className="text-xl font-bold text-white">
                  {formatSignedMinutes(j.evaluation.nominalBufferMinutes)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
