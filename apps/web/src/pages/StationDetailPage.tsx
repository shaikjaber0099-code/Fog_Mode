import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { SplitFlapText } from '../components/SplitFlapText';
import { fmtMinutes } from '../context/FogModeContext';
import { useNetworkExtension } from '../context/NetworkExtensionContext';

type BoardTab = 'arrivals' | 'departures' | 'platforms';

export function StationDetailPage() {
  const { code = 'NDLS' } = useParams();
  const navigate = useNavigate();
  const { dataSource, effectiveNowMin, simOpts } = useNetworkExtension();

  const station = dataSource.getStation(code.toUpperCase());
  const [tab, setTab] = useState<BoardTab>('arrivals');
  const [destFilter, setDestFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [classFilter, setClassFilter] = useState('All');

  const schedule = useMemo(
    () => (station ? dataSource.getPlatformSchedule(station.code, simOpts) : null),
    [dataSource, station, simOpts],
  );

  const arrivals = useMemo(
    () => (station ? dataSource.getArrivals(station.code, 360, simOpts) : []),
    [dataSource, station, simOpts],
  );

  const departures = useMemo(
    () => (station ? dataSource.getDepartures(station.code, 360, simOpts) : []),
    [dataSource, station, simOpts],
  );

  const stoppingTrains = useMemo(() => {
    if (!station) return [];
    const destQ = destFilter.trim().toLowerCase();
    return dataSource.registry.trains.filter((t) => {
      if (!t.stops.some((s) => s.stationCode === station.code)) return false;
      if (typeFilter !== 'All' && t.type !== typeFilter) return false;
      if (classFilter !== 'All' && !t.classes.includes(classFilter)) return false;
      if (destQ) {
        const matchStop = t.stops.some((s) => s.stationCode.toLowerCase().includes(destQ));
        if (
          !matchStop &&
          !t.name.toLowerCase().includes(destQ) &&
          !t.number.toLowerCase().includes(destQ)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [dataSource, station, destFilter, typeFilter, classFilter]);

  if (!station || !schedule) {
    return (
      <section className="fm-card mx-auto max-w-[680px]">
        <h1 className="fm-heading">STATION NOT FOUND</h1>
        <p className="text-sm" style={{ color: 'var(--mute)' }}>
          Could not locate station code <b>{code}</b> in the merged network.
        </p>
        <button type="button" className="fm-btn mt-3" onClick={() => navigate('/stations')}>
          Back to all stations
        </button>
      </section>
    );
  }

  // 6-hour Gantt timeline window: [nowMin - 30, nowMin + 330]
  const ganttStart = effectiveNowMin - 30;
  const ganttSpan = 360;
  const nowPct = ((effectiveNowMin - ganttStart) / ganttSpan) * 100;
  const pfPreview = station.platformList.slice(0, Math.min(8, station.platformList.length));

  return (
    <div className="mx-auto max-w-[1040px] space-y-3">
      {/* Header flip-digit board */}
      <section className="fm-board">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2 text-[10px] font-semibold tracking-[0.14em] opacity-75">
              <span>{station.code} · {station.zone.toUpperCase()} ZONE</span>
              <span className="rounded bg-[#E8A317] px-1.5 py-0.5 text-[9px] font-bold text-[#1b1400]">
                SIMULATED · AVAILABILITY NOT VERIFIED
              </span>
            </div>
            <div className="text-2xl font-bold text-white" style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '0.04em' }}>
              {station.name}
            </div>
            <div className="mt-0.5 text-xs opacity-70">
              {station.platforms} platforms · {schedule.allBlocks.length} movements/day · Fog sensitivity: {Math.round(station.fogSensitivity * 100)}%
            </div>
          </div>

          <div className="text-right">
            <div className="mb-1 text-[10px] font-semibold tracking-[0.14em] opacity-65">
              SIMULATED CLOCK · IST
            </div>
            <SplitFlapText text={fmtMinutes(effectiveNowMin)} size="lg" />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => setTab('arrivals')} className={`fm-btn px-3 py-1 text-xs ${tab === 'arrivals' ? 'on' : ''}`}>
            Arrivals ({arrivals.length})
          </button>
          <button type="button" onClick={() => setTab('departures')} className={`fm-btn px-3 py-1 text-xs ${tab === 'departures' ? 'on' : ''}`}>
            Departures ({departures.length})
          </button>
          <button type="button" onClick={() => setTab('platforms')} className={`fm-btn px-3 py-1 text-xs ${tab === 'platforms' ? 'on' : ''}`}>
            Platforms Gantt ({schedule.conflicts.length} conflicts)
          </button>
          <button type="button" onClick={() => navigate('/stations')} className="fm-btn px-3 py-1 text-xs">
            All stations
          </button>
        </div>
      </section>

      {/* Arrivals / Departures flip board */}
      {(tab === 'arrivals' || tab === 'departures') && (
        <section className="fm-card overflow-x-auto">
          <h2 className="fm-heading">{tab === 'arrivals' ? 'ARRIVALS (NEXT 6H)' : 'DEPARTURES (NEXT 6H)'}</h2>
          <table className="w-full min-w-[620px] border-collapse font-mono text-xs">
            <thead>
              <tr className="border-b text-left text-[10px] uppercase" style={{ borderColor: 'var(--line)', color: 'var(--mute)' }}>
                <th className="py-2 pr-2">Train</th>
                <th className="py-2 pr-2">Route</th>
                <th className="py-2 pr-2">Sched</th>
                <th className="py-2 pr-2">Exp</th>
                <th className="py-2 pr-2">Delay</th>
                <th className="py-2 pr-2">Platform</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {(tab === 'arrivals' ? arrivals : departures).slice(0, 30).map((b) => {
                const sched = tab === 'arrivals' ? b.schedArr : b.schedDep;
                const exp = tab === 'arrivals' ? b.effArr : b.effDep;
                return (
                  <tr
                    key={b.id}
                    onClick={() => navigate(`/train/${encodeURIComponent(b.trainNo)}`)}
                    className="cursor-pointer border-b hover:opacity-80"
                    style={{ borderColor: 'var(--line)' }}
                  >
                    <td className="py-2 pr-2">
                      <b>{b.trainNo}</b> <span style={{ color: 'var(--mute)' }}>{b.trainName}</span>
                    </td>
                    <td className="py-2 pr-2">{b.fromCode} → {b.toCode}</td>
                    <td className="py-2 pr-2">{fmtMinutes(sched)}</td>
                    <td className="py-2 pr-2 font-bold">{b.cancelled ? '--:--' : fmtMinutes(exp)}</td>
                    <td className="py-2 pr-2" style={{ color: b.delayMin >= 20 ? 'var(--crit)' : b.delayMin >= 8 ? 'var(--risk)' : 'var(--safe)' }}>
                      {b.cancelled ? 'CXL' : b.delayMin > 0 ? `+${b.delayMin}m` : 'On time'}
                    </td>
                    <td className="py-2 pr-2">
                      {b.disclosure.status === 'unknown' ? (
                        <span style={{ color: 'var(--mute)' }}>Unknown</span>
                      ) : (
                        <b>PF {b.platform}</b>
                      )}
                      {b.platformChanged && (
                        <span className="ml-1 rounded bg-[#E8A317] px-1 text-[9px] font-bold text-[#1b1400]">CHG</span>
                      )}
                    </td>
                    <td className="py-2">
                      {b.cancelled ? (
                        <span className="rounded bg-[#D64045] px-1.5 py-0.5 text-[9px] text-white">CANCELLED</span>
                      ) : b.conflict ? (
                        <span className="rounded bg-[#D64045] px-1.5 py-0.5 text-[9px] text-white">HOLD/CONFLICT</span>
                      ) : b.outerHoldMin > 0 ? (
                        <span className="rounded bg-[#E8A317] px-1.5 py-0.5 text-[9px] text-[#1b1400]">OUTER +{b.outerHoldMin}m</span>
                      ) : (
                        <span className="rounded bg-[#1F9D63] px-1.5 py-0.5 text-[9px] text-white">CLEAR</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {(tab === 'arrivals' ? arrivals : departures).length === 0 && (
                <tr>
                  <td colSpan={7} className="py-4 text-center" style={{ color: 'var(--mute)' }}>
                    No simulated movements in this 6-hour window. Try "Jump to time" in Plan → Extended Controls.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      )}

      {/* Platforms Gantt Timeline (next 6 hours) */}
      {tab === 'platforms' && (
        <section className="fm-card overflow-x-auto">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="fm-heading mb-0">PER-PLATFORM GANTT · NEXT 6 HOURS</h2>
            <span className="font-mono text-[10px]" style={{ color: 'var(--mute)' }}>
              {fmtMinutes(ganttStart)} → {fmtMinutes(ganttStart + ganttSpan)} · Red = conflict · Yellow border = platform change
            </span>
          </div>

          <div className="min-w-[680px] space-y-2">
            {schedule.platformIds.map((pf) => {
              const blocks = (schedule.slotsByPlatform[pf] ?? []).filter(
                (b) => b.blockEnd >= ganttStart && b.effArr <= ganttStart + ganttSpan,
              );
              return (
                <div key={pf} className="flex items-center gap-2">
                  <div className="w-12 shrink-0 font-mono text-xs font-bold" style={{ color: 'var(--ink)' }}>
                    PF {pf}
                  </div>
                  <div
                    className="relative h-9 flex-1 overflow-hidden rounded-lg border"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                  >
                    {/* Now line */}
                    <div
                      aria-label="Current simulated time"
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: `${Math.max(0, Math.min(100, nowPct))}%`,
                        width: 2,
                        background: '#D64045',
                        zIndex: 4,
                      }}
                    />
                    {blocks.map((b) => {
                      const leftPct = Math.max(0, ((b.effArr - ganttStart) / ganttSpan) * 100);
                      const rightPct = Math.min(100, ((b.blockEnd - ganttStart) / ganttSpan) * 100);
                      const widthPct = Math.max(2.8, rightPct - leftPct);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => navigate(`/train/${encodeURIComponent(b.trainNo)}`)}
                          title={`${b.trainNo} ${b.trainName} (${fmtMinutes(b.effArr)}–${fmtMinutes(b.effDep)}, +${b.delayMin}m)${b.conflict ? ' [CONFLICT]' : ''}`}
                          style={{
                            position: 'absolute',
                            top: 4,
                            bottom: 4,
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                            background: b.conflict || b.cancelled ? '#D64045' : b.color,
                            border: b.platformChanged ? '2px solid #E8A317' : 'none',
                            borderRadius: 6,
                            color: '#fff',
                            fontSize: 9,
                            fontFamily: 'monospace',
                            fontWeight: 700,
                            overflow: 'hidden',
                            whiteSpace: 'nowrap',
                            padding: '0 4px',
                            opacity: b.cancelled ? 0.5 : 0.94,
                            zIndex: 2,
                          }}
                        >
                          {b.trainNo}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Trains that stop here */}
      <section className="fm-card">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="fm-heading mb-0">TRAINS THAT STOP HERE ({stoppingTrains.length})</h2>
          <div className="flex flex-wrap gap-2">
            <input
              value={destFilter}
              onChange={(e) => setDestFilter(e.target.value)}
              placeholder="Filter destination / train"
              className="fm-input mt-0 w-[170px] py-1 text-xs"
            />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="fm-input mt-0 w-auto py-1 text-xs"
            >
              <option value="All">All types</option>
              <option value="Vande Bharat">Vande Bharat</option>
              <option value="Superfast">Superfast</option>
              <option value="Express">Express</option>
              <option value="Intercity">Intercity</option>
              <option value="Passenger">Passenger</option>
              <option value="Freight">Freight</option>
            </select>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="fm-input mt-0 w-auto py-1 text-xs"
            >
              <option value="All">All classes</option>
              <option value="1A">1A</option>
              <option value="2A">2A</option>
              <option value="3A">3A</option>
              <option value="SL">SL</option>
              <option value="CC">CC</option>
              <option value="2S">2S</option>
            </select>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {stoppingTrains.slice(0, 20).map((t) => (
            <button
              key={t.number}
              type="button"
              onClick={() => navigate(`/train/${encodeURIComponent(t.number)}`)}
              className="flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs hover:opacity-85"
              style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
            >
              <div>
                <div className="font-mono font-bold">
                  {t.number} · <span style={{ color: t.color }}>{t.type}</span>
                </div>
                <div className="font-semibold">{t.name}</div>
                <div className="text-[10px]" style={{ color: 'var(--mute)' }}>
                  {t.fromCode} → {t.toCode} · {t.classes.join(' ')}
                </div>
              </div>
              <span className="font-mono text-[10px]" style={{ color: 'var(--info)' }}>
                View →
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Facilities & Platform walking-time matrix */}
      <div className="grid gap-3 md:grid-cols-2">
        <section className="fm-card mb-0">
          <h2 className="fm-heading">FACILITIES</h2>
          <div className="flex flex-wrap gap-2">
            {station.facilities.map((f) => (
              <span
                key={f}
                className="rounded-full border px-3 py-1 text-xs font-medium"
                style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
              >
                {f}
              </span>
            ))}
          </div>
        </section>

        <section className="fm-card mb-0 overflow-x-auto">
          <h2 className="fm-heading">PLATFORM WALK MATRIX (MIN)</h2>
          <table className="w-full border-collapse text-center font-mono text-[11px]">
            <thead>
              <tr>
                <th className="p-1" style={{ color: 'var(--mute)' }}>PF</th>
                {pfPreview.map((p) => (
                  <th key={p} className="p-1" style={{ color: 'var(--mute)' }}>{p}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pfPreview.map((row) => (
                <tr key={row} className="border-t" style={{ borderColor: 'var(--line)' }}>
                  <th className="p-1" style={{ color: 'var(--mute)' }}>{row}</th>
                  {pfPreview.map((col) => (
                    <td key={col} className="p-1">
                      {station.walkingMatrix?.[row]?.[col] ?? '--'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
