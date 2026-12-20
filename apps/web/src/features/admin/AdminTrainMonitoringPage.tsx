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

  // Add-train form state
  const [trainNo, setTrainNo] = useState('');
  const [trainName, setTrainName] = useState('');
  const [fromCode, setFromCode] = useState('SC');
  const [toCode, setToCode] = useState('NDLS');
  const [dep, setDep] = useState('17:15');
  const [arr, setArr] = useState('06:30');
  const [delayMin, setDelayMin] = useState(0);

  // Merge catalog moving positions + admin-added/overridden trains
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
          source: ov ? ('admin' as const) : ('catalog' as const),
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
        source: 'admin',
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
        pulseColor: r.delayMinutes >= 30 ? '#D64045' : r.delayMinutes >= 15 ? '#E8A317' : '#1F9D63',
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1
            className="m-0 text-2xl font-bold text-white"
            style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '0.06em' }}
          >
            TRAIN MONITORING ({filtered.length})
          </h1>
          <p className="text-xs text-slate-400">
            Live simulated positions on Leaflet map · Add trains or inject delays
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="rounded-xl bg-[#2F6FDE] px-3.5 py-2 text-xs font-bold text-white"
        >
          {showAdd ? 'Close form' : '+ Add train'}
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddTrain}
          className="grid gap-2.5 rounded-2xl border border-white/15 bg-[#0E1B2C] p-4 sm:grid-cols-3"
        >
          <input
            required
            value={trainNo}
            onChange={(e) => setTrainNo(e.target.value)}
            placeholder="Train No (e.g. 12728)"
            className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white"
          />
          <input
            required
            value={trainName}
            onChange={(e) => setTrainName(e.target.value)}
            placeholder="Train Name"
            className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              value={fromCode}
              onChange={(e) => setFromCode(e.target.value)}
              placeholder="From"
              className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white uppercase"
            />
            <input
              required
              value={toCode}
              onChange={(e) => setToCode(e.target.value)}
              placeholder="To"
              className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white uppercase"
            />
          </div>
          <input
            type="time"
            value={dep}
            onChange={(e) => setDep(e.target.value)}
            className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white"
          />
          <input
            type="time"
            value={arr}
            onChange={(e) => setArr(e.target.value)}
            className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              max={240}
              value={delayMin}
              onChange={(e) => setDelayMin(Number(e.target.value))}
              placeholder="Delay min"
              className="w-24 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white"
            />
            <button type="submit" className="flex-1 rounded-xl bg-[#1F9D63] px-3 py-2 text-xs font-bold text-white">
              Save train
            </button>
          </div>
        </form>
      )}

      {/* Live Map reusing existing GeoMap */}
      <section className="rounded-2xl border border-white/10 bg-[#0E1B2C] p-2.5">
        <div className="fm-mapwrap" style={{ minHeight: 340 }}>
          <GeoMap
            theme="dark"
            base="streets"
            railway={true}
            route={activeRow?.stopsCoords ?? []}
            markers={markers}
            trainPos={activeRow?.currentPos ?? null}
            routeColor={activeRow && activeRow.delayMinutes >= 30 ? '#D64045' : '#60A5FA'}
            height={340}
          />
        </div>
      </section>

      {/* Search & Table */}
      <div className="rounded-2xl border border-white/10 bg-[#0E1B2C] p-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search train no, name, current or next station..."
          className="mb-3 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white outline-none"
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase text-slate-400">
                <th className="py-2 pr-2">Train</th>
                <th className="py-2 pr-2">Route</th>
                <th className="py-2 pr-2">Current</th>
                <th className="py-2 pr-2">Next</th>
                <th className="py-2 pr-2">Delay</th>
                <th className="py-2">Inject Delay</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr
                  key={r.trainNo}
                  onClick={() => setSelectedTrainNo(r.trainNo)}
                  className="cursor-pointer border-b border-white/10 hover:bg-white/5"
                >
                  <td className="py-2 pr-2">
                    <b className="font-mono text-white">{r.trainNo}</b>{' '}
                    <span className="text-slate-300">{r.name}</span>
                  </td>
                  <td className="py-2 pr-2 font-mono text-slate-400">
                    {r.fromCode} → {r.toCode}
                  </td>
                  <td className="py-2 pr-2 font-mono text-[#60A5FA]">{r.currentStation}</td>
                  <td className="py-2 pr-2 font-mono text-slate-300">{r.nextStation}</td>
                  <td
                    className="py-2 pr-2 font-mono font-bold"
                    style={{
                      color: r.delayMinutes >= 30 ? '#F87171' : r.delayMinutes >= 12 ? '#FBBF24' : '#34D399',
                    }}
                  >
                    +{r.delayMinutes}m
                  </td>
                  <td className="py-2" onClick={(e) => e.stopPropagation()}>
                    <div className="flex flex-wrap gap-1">
                      {[15, 30, 50].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => handleInjectDelay(r.trainNo, r.delayMinutes + d)}
                          className="rounded border border-white/20 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-white hover:bg-white/15"
                        >
                          +{d}m
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleInjectDelay(r.trainNo, 0)}
                        className="rounded border border-white/15 px-2 py-0.5 font-mono text-[10px] text-slate-300 hover:bg-white/10"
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
