import { useMemo, useState } from 'react';
import { formatSignedMinutes, type RiskStatus } from '@fog-mode/shared';
import { BufferMeter } from '../../components/BufferMeter';
import { ConfidenceRing } from '../../components/ConfidenceRing';
import { StatusBadge } from '../../components/StatusBadge';
import type { OpsJourneyRecord } from '../../services/opsStore';
import { useAdminOps } from './AdminContext';

export function AdminActiveJourneysPage() {
  const { snapshot, loading, lastSyncedAt, refresh } = useAdminOps();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RiskStatus>('ALL');
  const [selected, setSelected] = useState<OpsJourneyRecord | null>(null);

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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1
            className="m-0 text-2xl font-bold text-white"
            style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '0.06em' }}
          >
            ACTIVE PASSENGER JOURNEYS ({filtered.length})
          </h1>
          <p className="font-mono text-[11px] text-slate-400">
            Auto-refreshes every 5s · Last synced: {lastSyncedAt ?? 'loading…'}
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 font-mono text-xs text-white hover:bg-white/10"
        >
          Refresh
        </button>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#0E1B2C] p-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search passenger, train no, or station..."
          className="min-w-[220px] flex-1 rounded-xl border border-white/15 bg-black/30 px-3 py-1.5 text-xs text-white outline-none"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RiskStatus)}
          className="rounded-xl border border-white/15 bg-black/30 px-3 py-1.5 font-mono text-xs text-white"
        >
          <option value="ALL">All statuses</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="AT_RISK">AT_RISK</option>
          <option value="SAFE">SAFE</option>
          <option value="INSUFFICIENT_DATA">INSUFFICIENT_DATA</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0E1B2C]">
        {loading && snapshot.journeys.length === 0 ? (
          <div className="p-6 font-mono text-xs text-slate-400">Loading active journeys…</div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-xs text-slate-400">
            No matching passenger journeys found.
          </div>
        ) : (
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase text-slate-400">
                <th className="px-4 py-3">Passenger</th>
                <th className="px-4 py-3">Train A → Train B</th>
                <th className="px-4 py-3">Change</th>
                <th className="px-4 py-3">Spare Min</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((j) => (
                <tr
                  key={j.id}
                  onClick={() => setSelected(j)}
                  className="cursor-pointer border-b border-white/10 transition hover:bg-white/5"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{j.userName}</div>
                    <div className="font-mono text-[10px] text-slate-400">{j.userEmail}</div>
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {j.journey.trainA.trainNo} → {j.journey.trainB.trainNo}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-[#60A5FA]">
                    {j.journey.interchangeCode}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-white">
                    {formatSignedMinutes(j.evaluation.nominalBufferMinutes)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={j.evaluation.status} size="sm" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Risk breakdown drawer (reuses exact passenger components!) */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Passenger journey risk breakdown"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-full w-full max-w-[440px] overflow-y-auto border-l border-white/15 bg-[#0E1B2C] p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[10px] uppercase text-slate-400">
                  PASSENGER RISK BREAKDOWN
                </div>
                <h2 className="mt-0.5 text-lg font-bold text-white">{selected.userName}</h2>
                <div className="font-mono text-xs text-slate-400">
                  {selected.journey.trainA.fromCode} → {selected.journey.interchangeCode} → {selected.journey.trainB.toCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-white/20 px-2.5 py-1 text-xs text-white"
              >
                Close
              </button>
            </div>

            <div className="flex items-center gap-3">
              <StatusBadge status={selected.evaluation.status} />
              <ConfidenceRing confidence={selected.evaluation.confidence} />
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-200">
              {selected.evaluation.explanation}
            </p>

            <div className="mt-3 rounded-xl bg-white p-3 text-slate-900">
              <BufferMeter
                best={selected.evaluation.bestBufferMinutes}
                nominal={selected.evaluation.nominalBufferMinutes}
                conservative={selected.evaluation.conservativeBufferMinutes}
              />
            </div>

            <div className="mt-4 space-y-1.5 rounded-xl border border-white/10 bg-black/25 p-3 font-mono text-[11px] text-slate-300">
              <div>Train A: {selected.journey.trainA.trainNo} ({selected.journey.trainA.trainName})</div>
              <div>Train B: {selected.journey.trainB.trainNo} ({selected.journey.trainB.trainName})</div>
              <div>Delay: +{Math.round(selected.evaluation.delayMinutes ?? 0)}m</div>
              <div>Transfer walk: {Math.round(selected.evaluation.transfer.minMinutes)}–{Math.round(selected.evaluation.transfer.maxMinutes)}m</div>
              <div>Updated: {new Date(selected.updatedAtUtc).toLocaleTimeString()}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
