import { useState } from 'react';
import { fmtMinutes } from '../context/FogModeContext';
import { useNetworkExtension } from '../context/NetworkExtensionContext';

export function TripRoutePlannerPanel({
  onPickPair,
}: {
  onPickPair: (payload: {
    fromCode: string;
    midCode: string;
    toCode: string;
    trainANo: string;
    trainAName: string;
    trainADep: string;
    trainAArr: string;
    trainBNo: string;
    trainBName: string;
    trainBDep: string;
    trainBArr: string;
  }) => void;
}) {
  const { dataSource } = useNetworkExtension();
  const stations = dataSource.getStations();
  const [from, setFrom] = useState('SC');
  const [to, setTo] = useState('NDLS');

  const result = dataSource.getRoutes(from, to);

  return (
    <section className="fm-card mb-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="fm-heading mb-0">SMART ROUTE FINDER (ALL {stations.length} STATIONS)</h2>
        <span className="rounded bg-[#E8A317] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#1b1400]">
          SIMULATED · AVAILABILITY NOT VERIFIED
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <label className="text-[11px] font-semibold" style={{ color: 'var(--mute)' }}>
          From station
          <select value={from} onChange={(e) => setFrom(e.target.value)} className="fm-input mt-1 py-1.5 text-xs">
            {stations.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code} · {s.name} ({s.zone})
              </option>
            ))}
          </select>
        </label>
        <label className="text-[11px] font-semibold" style={{ color: 'var(--mute)' }}>
          To station
          <select value={to} onChange={(e) => setTo(e.target.value)} className="fm-input mt-1 py-1.5 text-xs">
            {stations.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code} · {s.name} ({s.zone})
              </option>
            ))}
          </select>
        </label>
      </div>

      {result.shortestPath && (
        <div className="mt-2.5 rounded-lg border px-2.5 py-2 font-mono text-[11px]" style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}>
          Dijkstra path: {result.shortestPath.path.join(' → ')} ·{' '}
          {result.shortestPath.totalDistanceKm} km · Suggested hub:{' '}
          <b>{result.suggestedInterchange ?? 'direct'}</b>
        </div>
      )}

      {result.oneChange.length > 0 && (
        <div className="mt-2.5 space-y-1.5">
          {result.oneChange.slice(0, 3).map((opt, idx) => (
            <button
              key={`${opt.trainA.number}-${opt.trainB.number}-${idx}`}
              type="button"
              onClick={() =>
                onPickPair({
                  fromCode: from,
                  midCode: opt.interchangeCode,
                  toCode: to,
                  trainANo: opt.trainA.number,
                  trainAName: opt.trainA.name,
                  trainADep: fmtMinutes(opt.legAFrom.departureMin),
                  trainAArr: fmtMinutes(opt.legAHub.arrivalMin),
                  trainBNo: opt.trainB.number,
                  trainBName: opt.trainB.name,
                  trainBDep: fmtMinutes(opt.legBHub.departureMin),
                  trainBArr: fmtMinutes(opt.legBTo.arrivalMin),
                })
              }
              className="flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs hover:opacity-85"
              style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
            >
              <div>
                <div className="font-mono font-bold">
                  {opt.trainA.number} → {opt.interchangeCode} → {opt.trainB.number}
                </div>
                <div className="text-[10px]" style={{ color: 'var(--mute)' }}>
                  {opt.trainA.name} + {opt.trainB.name} · wait {opt.waitMinutes}m
                </div>
              </div>
              <span className="font-mono text-[10px]" style={{ color: 'var(--info)' }}>
                Use pair →
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
