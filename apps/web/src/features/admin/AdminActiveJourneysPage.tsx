import { useMemo, useState } from 'react';
import { formatSignedMinutes, type RiskStatus } from '@fog-mode/shared';
import { BufferMeter } from '../../components/BufferMeter';
import { ConfidenceRing } from '../../components/ConfidenceRing';
import { StatusBadge } from '../../components/StatusBadge';
import type { OpsJourneyRecord } from '../../services/opsStore';
import { useAdminOps } from './AdminContext';
import { OpsStatusTag } from './OpsStatusTag';

export function AdminActiveJourneysPage() {
  const { snapshot, loading, lastSyncedAt, refresh } = useAdminOps();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RiskStatus>('ALL');
  const [selected, setSelected] = useState<OpsJourneyRecord | null>(null);

  const mono = { fontFamily: "'IBM Plex Mono', monospace" };
  const heading = { fontFamily: "'Barlow Condensed', sans-serif" };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.journeys.filter((j) => {
      if (statusFilter !== 'ALL' && j.evaluation.status !== statusFilter) return false;
      if (!q) return true;
      return (
        j.userName.toLowerCase().includes(q) ||
        j.userEmail.toLowerCase().includes(q) ||
        j.journey.trainA.trainNo.toLowerCase().includes(q) ||
        j.journey.trainB.trainNo.toLowerCase().includes(q) ||
        j.journey.interchangeCode.toLowerCase().includes(q)
      );
    });
  }, [snapshot.journeys, search, statusFilter]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
            Active Passenger Journeys ({filtered.length})
          </h1>
          <p className="text-[11px] text-[#9ca3af] tabular-nums" style={mono}>
            AUTO-REFRESH 5S · LAST SYNCED {lastSyncedAt ?? '--:--:--'}
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="rounded-[3px] border border-[#2e3338] bg-[#23272b] px-3 py-1.5 text-[11px] text-[#e5e7eb]"
          style={mono}
        >
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-[3px] border border-[#2e3338] bg-[#1d2023] p-2.5" style={mono}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search passenger, train no, or station..."
          className="min-w-[220px] flex-1 rounded-[3px] border border-[#2e3338] bg-[#16181a] px-3 py-1.5 text-xs text-[#f3f4f6] outline-none"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RiskStatus)}
          className="rounded-[3px] border border-[#2e3338] bg-[#16181a] px-3 py-1.5 text-xs text-[#f3f4f6]"
        >
          <option value="ALL">All statuses</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="AT_RISK">AT RISK</option>
          <option value="SAFE">SAFE</option>
          <option value="INSUFFICIENT_DATA">NO SIGNAL</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-[3px] border border-[#2e3338] bg-[#1d2023]">
        {loading && snapshot.journeys.length === 0 ? (
          <div className="p-4 text-xs text-[#9ca3af]" style={mono}>Loading active journeys…</div>
        ) : filtered.length === 0 ? (
          <div className="p-4 text-xs text-[#9ca3af]" style={mono}>No matching passenger journeys found.</div>
        ) : (
          <table className="w-full min-w-[640px] border-collapse text-left text-xs" style={mono}>
            <thead>
              <tr className="border-b border-[#2e3338] bg-[#1a1d20] text-[10px] uppercase tracking-wider text-[#9ca3af]">
                <th className="px-3.5 py-2.5">Passenger</th>
                <th className="px-3.5 py-2.5">Route (Train A → B)</th>
                <th className="px-3.5 py-2.5">Change</th>
                <th className="px-3.5 py-2.5">Spare Min</th>
                <th className="px-3.5 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2e3338]">
              {filtered.map((j) => (
                <tr
                  key={j.id}
                  onClick={() => setSelected(j)}
                  className="cursor-pointer hover:bg-[#23272b]"
                >
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold text-[#f3f4f6]">{j.userName}</div>
                    <div className="text-[10px] text-[#6b7280]">{j.userEmail}</div>
                  </td>
                  <td className="px-3.5 py-2.5 tabular-nums text-[#d1d5db]">
                    {j.journey.trainA.fromCode} ({j.journey.trainA.trainNo}) → {j.journey.trainB.toCode} ({j.journey.trainB.trainNo})
                  </td>
                  <td className="px-3.5 py-2.5 font-semibold text-[#e5e7eb]">
                    {j.journey.interchangeCode}
                  </td>
                  <td className="px-3.5 py-2.5 font-bold tabular-nums text-[#f3f4f6]">
                    {formatSignedMinutes(j.evaluation.nominalBufferMinutes)}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <OpsStatusTag status={j.evaluation.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Passenger journey risk breakdown"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-full w-full max-w-[440px] overflow-y-auto border-l border-[#2e3338] bg-[#1d2023] p-5"
          >
            <div className="mb-4 flex items-start justify-between gap-2 border-b border-[#2e3338] pb-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#9ca3af]" style={mono}>
                  PASSENGER RISK BREAKDOWN
                </div>
                <h2 className="mt-0.5 text-xl font-bold text-[#f3f4f6]" style={heading}>
                  {selected.userName}
                </h2>
                <div className="text-xs text-[#9ca3af]" style={mono}>
                  {selected.journey.trainA.fromCode} → {selected.journey.interchangeCode} → {selected.journey.trainB.toCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-[3px] border border-[#2e3338] bg-[#23272b] px-2.5 py-1 text-xs text-[#e5e7eb]"
                style={mono}
              >
                Close
              </button>
            </div>

            <div className="flex items-center gap-3">
              <StatusBadge status={selected.evaluation.status} />
              <ConfidenceRing confidence={selected.evaluation.confidence} />
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#d1d5db]">
              {selected.evaluation.explanation}
            </p>

            <div className="mt-3 rounded-[3px] bg-white p-3 text-slate-900">
              <BufferMeter
                best={selected.evaluation.bestBufferMinutes}
                nominal={selected.evaluation.nominalBufferMinutes}
                conservative={selected.evaluation.conservativeBufferMinutes}
              />
            </div>

            <div className="mt-4 space-y-1.5 rounded-[3px] border border-[#2e3338] bg-[#16181a] p-3 text-[11px] tabular-nums text-[#d1d5db]" style={mono}>
              <div>Train A: {selected.journey.trainA.trainNo} ({selected.journey.trainA.trainName})</div>
              <div>Train B: {selected.journey.trainB.trainNo} ({selected.journey.trainB.trainName})</div>
              <div>Delay: +{Math.round(selected.evaluation.delayMinutes ?? 0)}m</div>
              <div>Walk: {Math.round(selected.evaluation.transfer.minMinutes)}–{Math.round(selected.evaluation.transfer.maxMinutes)}m</div>
              <div>Updated: {new Date(selected.updatedAtUtc).toLocaleTimeString()}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
