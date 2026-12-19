import { useNavigate } from 'react-router-dom';
import { fmtMinutes, useFogMode } from '../context/FogModeContext';
import { useNetworkExtension } from '../context/NetworkExtensionContext';

export function NonHeroPlatformStrip() {
  const navigate = useNavigate();
  const { journey } = useFogMode();
  const { dataSource, isHeroJourney, simOpts, extraAlerts } = useNetworkExtension();

  if (isHeroJourney) return null;

  const sched = dataSource.getPlatformSchedule(journey.interchangeCode, simOpts);
  const blockA = sched?.allBlocks.find((b) => b.trainNo === journey.trainA.trainNo) ?? null;
  const blockB = sched?.allBlocks.find((b) => b.trainNo === journey.trainB.trainNo) ?? null;

  const pfAText = !blockA
    ? 'Platform unknown'
    : blockA.disclosure.status === 'unknown'
      ? `Platform unknown (announces ~${blockA.disclosure.minutesUntilAnnouncement}m)`
      : `PF ${blockA.platform}${blockA.platformChanged ? ' (changed)' : ''}`;

  const pfBText = !blockB
    ? 'Platform unknown'
    : blockB.cancelled
      ? 'CANCELLED'
      : blockB.disclosure.status === 'unknown'
        ? `Platform unknown (announces ~${blockB.disclosure.minutesUntilAnnouncement}m)`
        : `PF ${blockB.platform}${blockB.platformChanged ? ' (changed)' : ''}`;

  return (
    <section className="fm-card mt-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="fm-heading mb-0">
          PLATFORMS AT {journey.interchangeCode}
        </h3>
        <button
          type="button"
          className="fm-btn px-2.5 py-1 text-[11px]"
          onClick={() => navigate(`/station/${encodeURIComponent(journey.interchangeCode)}`)}
        >
          Open station board →
        </button>
      </div>
      <div className="grid gap-2 font-mono text-xs sm:grid-cols-2">
        <div className="rounded-lg border p-2.5" style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}>
          <div className="text-[10px]" style={{ color: 'var(--mute)' }}>TRAIN A · {journey.trainA.trainNo} ARRIVAL</div>
          <div className="mt-0.5 font-bold" style={{ color: 'var(--ink)' }}>{pfAText}</div>
        </div>
        <div className="rounded-lg border p-2.5" style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}>
          <div className="text-[10px]" style={{ color: 'var(--mute)' }}>TRAIN B · {journey.trainB.trainNo} DEPARTURE</div>
          <div className="mt-0.5 font-bold" style={{ color: blockB?.cancelled ? 'var(--crit)' : 'var(--ink)' }}>{pfBText}</div>
        </div>
      </div>
      {extraAlerts.length > 0 && (
        <div className="mt-2.5 text-[11px]" style={{ color: 'var(--risk)' }}>
          {extraAlerts.length} simulated network alert(s) active — check Alerts tab.
        </div>
      )}
    </section>
  );
}

export function NonHeroNextTrains() {
  const navigate = useNavigate();
  const { journey } = useFogMode();
  const { dataSource, isHeroJourney, simOpts } = useNetworkExtension();

  if (isHeroJourney) return null;

  const deps = dataSource
    .getDepartures(journey.interchangeCode, 480, simOpts)
    .filter((b) => b.trainNo !== journey.trainA.trainNo && b.trainType !== 'Freight')
    .slice(0, 6);

  return (
    <section className="fm-card mt-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="fm-heading mb-0">
          CATALOG DEPARTURES FROM {journey.interchangeCode}
        </h3>
        <span className="rounded bg-[#E8A317] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#1b1400]">
          SIMULATED · AVAILABILITY NOT VERIFIED
        </span>
      </div>
      <div className="space-y-2">
        {deps.map((b, idx) => (
          <button
            key={b.id}
            type="button"
            onClick={() => navigate(`/train/${encodeURIComponent(b.trainNo)}`)}
            className="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs hover:opacity-85"
            style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
          >
            <div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono font-bold">
                <span>{b.trainNo}</span>
                <span>{b.trainName}</span>
                {idx === 0 && !b.cancelled && (
                  <span className="rounded-full bg-[#1F9D63] px-2 py-0.5 text-[9px] text-white">
                    Best catch
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]" style={{ color: 'var(--mute)' }}>
                <span>dep {fmtMinutes(b.effDep)} → {b.toCode}</span>
                {b.classes.map((cls) => (
                  <span
                    key={cls}
                    className="rounded border px-1 py-[1px] text-[9px]"
                    style={{ borderColor: 'var(--line)' }}
                  >
                    {cls}
                  </span>
                ))}
              </div>
            </div>
            <span className="font-mono text-[10px]" style={{ color: b.conflict ? 'var(--crit)' : 'var(--info)' }}>
              {b.disclosure.status === 'unknown' ? 'PF ?' : `PF ${b.platform}`}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function ExtraNetworkAlertsCard() {
  const { extraAlerts } = useNetworkExtension();
  if (extraAlerts.length === 0) return null;

  return (
    <section className="fm-card mt-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="fm-heading mb-0">EXTENDED NETWORK ALERTS ({extraAlerts.length})</h3>
        <span className="rounded bg-[#E8A317] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#1b1400]">
          SIMULATED
        </span>
      </div>
      <div className="space-y-2">
        {extraAlerts.map((a) => (
          <div
            key={a.id}
            className="rounded-xl border p-2.5 text-xs"
            style={{
              background: 'var(--bg)',
              borderColor: a.severity === 'urgent' ? 'var(--crit)' : 'var(--risk)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <b style={{ color: 'var(--ink)' }}>{a.title}</b>
              <span className="font-mono text-[10px] uppercase" style={{ color: 'var(--mute)' }}>
                {a.type.replace(/_/g, ' ')}
              </span>
            </div>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--mute)' }}>
              {a.body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
