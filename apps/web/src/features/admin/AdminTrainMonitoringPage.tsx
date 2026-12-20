import { useMemo, useState, type FormEvent } from 'react';
import { useNetworkExtension } from '../../context/NetworkExtensionContext';
import GeoMap, { type GeoMapMarker } from '../../lib/GeoMap';
import { opsStore } from '../../services/opsStore';
import { useAuth } from '../auth';
import { useAdminOps } from './AdminContext';

export function AdminTrainMonitoringPage() {
  const { user } = useAuth();
  const { dataSource, effectiveNowMin, simOpts } = useNetworkExtension();
  const { snapshot, refresh } = useAdminOps();

  const [selectedTrainNo, setSelectedTrainNo] = useState<string>('12723');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [trainNo, setTrainNo] = useState('');
  const [trainName, setTrainName] = useState('');
  const [fromCode, setFromCode] = useState('SC');
  const [toCode, setToCode] = useState('NDLS');
  const [dep, setDep] = useState('17:15');
  const [arr, setArr] = useState('06:30');
  const [delayMin, setDelayMin] = useState(0);

  const mono = { fontFamily: "'IBM Plex Mono', monospace" };
  const heading = { fontFamily: "'Barlow Condensed', sans-serif" };

  const rows = useMemo(() => {
    const overrides = new Map(snapshot.trains.map((t) => [t.trainNo, t]));
    const catalogRows = dataSource.registry.trains
      .filter((t) => t.type !== 'Freight')
      .slice(0, 40)
      .map((t) => {
        const pos = dataSource.getTrainPosition(t.number, effectiveNowMin, simOpts);
        const ov = overrides.get(t.number);
        const effectiveDelay = ov ? ov.delayMinutes : (pos?.currentDelayMin ?? 0);
        return {
          trainNo: t.number,
          name: t.name,
          fromCode: t.fromCode,
          toCode: t.toCode,
          currentStation: pos?.currentStop.stationCode ?? t.fromCode,
          nextStation: pos?.nextStop.stationCode ?? t.toCode,
          delayMinutes: effectiveDelay,
          currentPos: pos?.currentPos ?? ([17.4344, 78.5013] as [number, number]),
          stopsCoords: (pos?.stops ?? []).map((s) => [s.lat, s.lng] as [number, number]),
        };
      });

    const catalogNos = new Set(catalogRows.map((r) => r.trainNo));
    for (const ov of snapshot.trains) {
      if (catalogNos.has(ov.trainNo)) continue;
      const f = dataSource.getStation(ov.fromCode);
      const t = dataSource.getStation(ov.toCode);
      const pos: [number, number] = f && t ? [(f.lat + t.lat) / 2, (f.lng + t.lng) / 2] : [21.152, 79.0882];
      catalogRows.unshift({
        trainNo: ov.trainNo,
        name: ov.name,
        fromCode: ov.fromCode,
        toCode: ov.toCode,
        currentStation: ov.fromCode,
        nextStation: ov.toCode,
        delayMinutes: ov.delayMinutes,
        currentPos: pos,
        stopsCoords: f && t ? [[f.lat, f.lng], [t.lat, t.lng]] : [],
      });
    }
    return catalogRows;
  }, [dataSource, effectiveNowMin, simOpts, snapshot.trains]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.trainNo.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.currentStation.toLowerCase().includes(q) ||
        r.nextStation.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const activeRow = rows.find((r) => r.trainNo === selectedTrainNo) ?? rows[0] ?? null;

  const markers = useMemo<GeoMapMarker[]>(
    () =>
      filtered.slice(0, 20).map((r) => ({
        pos: r.currentPos,
        label: `${r.trainNo} (+${r.delayMinutes}m)`,
        pulse: r.trainNo === activeRow?.trainNo || r.delayMinutes >= 30,
        pulseColor: r.delayMinutes >= 30 ? '#ef4444' : r.delayMinutes >= 15 ? '#f59e0b' : '#22c55e',
      })),
    [filtered, activeRow?.trainNo],
  );

  async function handleInjectDelay(no: string, mins: number) {
    if (!user) return;
    await opsStore.injectTrainDelay(no, mins, { id: user.id, email: user.email, role: user.role });
    await refresh();
  }

  async function handleAddTrain(e: FormEvent) {
    e.preventDefault();
    if (!user || !trainNo.trim() || !trainName.trim()) return;
    await opsStore.addTrain(
      {
        trainNo: trainNo.trim(),
        name: trainName.trim(),
        fromCode: fromCode.trim().toUpperCase(),
        toCode: toCode.trim().toUpperCase(),
        stops: [
          { code: fromCode.trim().toUpperCase(), arr: dep, dep },
          { code: toCode.trim().toUpperCase(), arr, dep: arr },
        ],
        delayMinutes: Number(delayMin) || 0,
      },
      { id: user.id, email: user.email, role: user.role },
    );
    setSelectedTrainNo(trainNo.trim());
    setTrainNo('');
    setTrainName('');
    setShowAdd(false);
    await refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="m-0 text-2xl font-bold uppercase tracking-wide text-[#f3f4f6]" style={heading}>
            Train Monitoring ({filtered.length})
          </h1>
          <p className="text-[11px] text-[#9ca3af]" style={mono}>
            MOVING SIMULATED POSITIONS · ADD TRAINS &amp; INJECT DELAYS
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="rounded-[3px] border border-[#f59e0b] bg-[#23272b] px-3 py-1.5 text-xs font-bold text-[#f59e0b]"
          style={mono}
        >
          {showAdd ? 'Close' : '+ Add train'}
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddTrain}
          className="grid gap-2 rounded-[3px] border border-[#2e3338] bg-[#1d2023] p-3 sm:grid-cols-3"
          style={mono}
        >
          <input required value={trainNo} onChange={(e) => setTrainNo(e.target.value)} placeholder="Train No" className="rounded-[3px] border border-[#2e3338] bg-[#16181a] px-2.5 py-1.5 text-xs text-white" />
          <input required value={trainName} onChange={(e) => setTrainName(e.target.value)} placeholder="Train Name" className="rounded-[3px] border border-[#2e3338] bg-[#16181a] px-2.5 py-1.5 text-xs text-white" />
          <div className="grid grid-cols-2 gap-2">
            <input required value={fromCode} onChange={(e) => setFromCode(e.target.value)} placeholder="From" className="rounded-[3px] border border-[#2e3338] bg-[#16181a] px-2.5 py-1.5 text-xs uppercase text-white" />
            <input required value={toCode} onChange={(e) => setToCode(e.target.value)} placeholder="To" className="rounded-[3px] border border-[#2e3338] bg-[#16181a] px-2.5 py-1.5 text-xs uppercase text-white" />
          </div>
          <input type="time" value={dep} onChange={(e) => setDep(e.target.value)} className="rounded-[3px] border border-[#2e3338] bg-[#16181a] px-2.5 py-1.5 text-xs text-white" />
          <input type="time" value={arr} onChange={(e) => setArr(e.target.value)} className="rounded-[3px] border border-[#2e3338] bg-[#16181a] px-2.5 py-1.5 text-xs text-white" />
          <div className="flex gap-2">
            <input type="number" min={0} max={240} value={delayMin} onChange={(e) => setDelayMin(Number(e.target.value))} className="w-20 rounded-[3px] border border-[#2e3338] bg-[#16181a] px-2 py-1.5 text-xs text-white" />
            <button type="submit" className="flex-1 rounded-[3px] bg-[#22c55e] px-3 py-1.5 text-xs font-bold text-[#16181a]">Save</button>
          </div>
        </form>
      )}

      <section className="rounded-[3px] border border-[#2e3338] bg-[#1d2023] p-2">
        <div className="fm-mapwrap" style={{ minHeight: 320 }}>
          <GeoMap
            theme="dark"
            base="streets"
            railway={true}
            route={activeRow?.stopsCoords ?? []}
            markers={markers}
            trainPos={activeRow?.currentPos ?? null}
            routeColor={activeRow && activeRow.delayMinutes >= 30 ? '#ef4444' : '#f59e0b'}
            height={320}
          />
        </div>
      </section>

      <div className="rounded-[3px] border border-[#2e3338] bg-[#1d2023]">
        <div className="border-b border-[#2e3338] p-2.5" style={mono}>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter train no, name, or station..."
            className="w-full rounded-[3px] border border-[#2e3338] bg-[#16181a] px-3 py-1.5 text-xs text-white outline-none"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs" style={mono}>
            <thead>
              <tr className="border-b border-[#2e3338] bg-[#1a1d20] text-[10px] uppercase text-[#9ca3af]">
                <th className="px-3 py-2">Train</th>
                <th className="px-3 py-2">Route</th>
                <th className="px-3 py-2">Current</th>
                <th className="px-3 py-2">Next</th>
                <th className="px-3 py-2">Delay</th>
                <th className="px-3 py-2">Inject Delay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2e3338]">
              {filtered.map((r) => (
                <tr
                  key={r.trainNo}
                  onClick={() => setSelectedTrainNo(r.trainNo)}
                  className="cursor-pointer hover:bg-[#23272b]"
                >
                  <td className="px-3 py-2 tabular-nums">
                    <b className="text-[#f3f4f6]">{r.trainNo}</b>{' '}
                    <span className="text-[#9ca3af]">{r.name}</span>
                  </td>
                  <td className="px-3 py-2 text-[#9ca3af]">{r.fromCode} → {r.toCode}</td>
                  <td className="px-3 py-2 text-[#e5e7eb]">{r.currentStation}</td>
                  <td className="px-3 py-2 text-[#9ca3af]">{r.nextStation}</td>
                  <td
                    className="px-3 py-2 font-bold tabular-nums"
                    style={{
                      color: r.delayMinutes >= 30 ? '#ef4444' : r.delayMinutes >= 12 ? '#f59e0b' : '#22c55e',
                    }}
                  >
                    +{r.delayMinutes}m
                  </td>
                  <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                    <div className="flex flex-wrap gap-1 tabular-nums">
                      {[15, 30, 50].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => handleInjectDelay(r.trainNo, r.delayMinutes + d)}
                          className="rounded-[2px] border border-[#2e3338] bg-[#23272b] px-2 py-0.5 text-[10px] text-[#e5e7eb] hover:border-[#6b7280]"
                        >
                          +{d}m
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleInjectDelay(r.trainNo, 0)}
                        className="rounded-[2px] border border-[#2e3338] px-2 py-0.5 text-[10px] text-[#9ca3af]"
                      >
                        Reset
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
