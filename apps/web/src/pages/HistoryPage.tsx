import { useFogMode } from '../context/FogModeContext';

export function HistoryPage() {
  const { history } = useFogMode();
  const totalSaved = history.reduce((acc, h) => acc + h.minutesSaved, 0);
  const madeIt = history.filter((h) => h.outcome === 'made_it').length;

  return (
    <div className="mx-auto max-w-[680px] space-y-3">
      <h1 className="fm-heading mb-0 text-2xl">PAST TRIPS &amp; MINUTES SAVED</h1>

      <section className="fm-card grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--mute)' }}>
            Minutes saved
          </div>
          <div className="font-mono text-2xl font-bold" style={{ color: 'var(--safe)' }}>
            {totalSaved}m
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--mute)' }}>
            Connections made
          </div>
          <div className="font-mono text-2xl font-bold">
            {madeIt}/{history.length}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--mute)' }}>
            Data source
          </div>
          <div className="font-mono text-xs font-bold pt-2" style={{ color: '#E8A317' }}>
            SIMULATED
          </div>
        </div>
      </section>

      {history.map((item) => (
        <article key={item.id} className="fm-card">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="font-mono text-[11px]" style={{ color: 'var(--mute)' }}>
                {item.dateLabel} · {item.trains}
              </span>
              <h2 className="font-bold">{item.route}</h2>
              <p className="mt-1 text-xs" style={{ color: 'var(--mute)' }}>
                {item.note}
              </p>
            </div>
            <span
              className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold text-white"
              style={{ background: item.outcome === 'made_it' ? 'var(--safe)' : 'var(--crit)' }}
            >
              {item.outcome === 'made_it' ? 'Made it' : 'Missed'}
            </span>
          </div>
          <div className="mt-2 font-mono text-[11px]" style={{ color: 'var(--mute)' }}>
            Peak delay: +{item.delayMinutes}m · Saved ~{item.minutesSaved}m
          </div>
        </article>
      ))}
    </div>
  );
}
