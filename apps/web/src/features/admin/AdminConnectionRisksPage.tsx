import { useMemo } from 'react';
import { formatSignedMinutes, type RiskStatus } from '@fog-mode/shared';
import { useAdminOps } from './AdminContext';
import { OpsStatusTag } from './OpsStatusTag';

const RISK_PRIORITY: Record<RiskStatus, number> = {
  CRITICAL: 0,
  AT_RISK: 1,
  INSUFFICIENT_DATA: 2,
  SAFE: 3,
};

export function AdminConnectionRisksPage() {
  const { snapshot } = useAdminOps();
  const mono = { fontFamily: "'IBM Plex Mono', monospace" };
  const heading = { fontFamily: "'Barlow Condensed', sans-serif" };

  const sorted = useMemo(
    () =>
      [...snapshot.journeys].sort(
        (a, b) =>
          (RISK_PRIORITY[a.evaluation.status] ?? 9) - (RISK_PRIORITY[b.evaluation.status] ?? 9),
      ),
    [snapshot.journeys],
  );

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
          Connection Risks ({sorted.length})
        </h1>
        <p className="text-[11px] text-[#9ca3af]" style={mono}>
          SORTED BY ENGINE PRIORITY (CRITICAL → AT RISK → NO SIGNAL → SAFE)
        </p>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-[3px] border border-[#2e3338] bg-[#1d2023] p-5 text-xs text-[#9ca3af]" style={mono}>
          No passenger connections evaluated yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[3px] border border-[#2e3338] bg-[#1d2023]">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs" style={mono}>
            <thead>
              <tr className="border-b border-[#2e3338] bg-[#1a1d20] text-[10px] uppercase text-[#9ca3af]">
                <th className="px-3.5 py-2">Status</th>
                <th className="px-3.5 py-2">Connection</th>
                <th className="px-3.5 py-2">Passenger</th>
                <th className="px-3.5 py-2">Conf</th>
                <th className="px-3.5 py-2 text-right">Spare</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2e3338]">
              {sorted.map((j) => (
                <tr key={j.id} className="hover:bg-[#23272b]">
                  <td className="px-3.5 py-2.5"><OpsStatusTag status={j.evaluation.status} /></td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold text-[#f3f4f6] tabular-nums">
                      {j.journey.trainA.trainNo} → {j.journey.interchangeCode} → {j.journey.trainB.trainNo}
                    </div>
                    <div className="max-w-md truncate text-[10px] text-[#9ca3af]">{j.evaluation.explanation}</div>
                  </td>
                  <td className="px-3.5 py-2.5 text-[#d1d5db]">{j.userName}</td>
                  <td className="px-3.5 py-2.5 tabular-nums text-[#9ca3af]">{j.evaluation.confidence}%</td>
                  <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-[#f3f4f6]">
                    {formatSignedMinutes(j.evaluation.nominalBufferMinutes)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
