import { formatIstTime } from '@fog-mode/shared';
import { useFogMode } from '../../context/FogModeContext';

export function EventTimeline() {
  const { snap } = useFogMode();
  const events = [...snap.alerts].reverse().slice(0, 6);

  return (
    <section className="fm-card" aria-label="Event timeline">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="fm-heading mb-0">Event timeline</h3>
        <span className="font-mono text-[10px] uppercase" style={{ color: 'var(--mute)' }}>
          {events.length} events · SIMULATED
        </span>
      </div>

      {events.length === 0 ? (
        <p className="text-xs" style={{ color: 'var(--mute)' }}>
          No status changes recorded yet. Press Start journey to watch events appear.
        </p>
      ) : (
        <ul className="space-y-2">
          {events.map((ev) => (
            <li
              key={ev.id}
              className="flex items-start gap-2.5 border-b pb-2 last:border-b-0 last:pb-0"
              style={{ borderColor: 'var(--line)' }}
            >
              <span className="font-mono text-[11px] tabular" style={{ color: 'var(--mute)' }}>
                {formatIstTime(ev.timestampUtc)}
              </span>
              <span
                className="shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase"
                style={{ borderColor: 'var(--line)', color: 'var(--ink-2)' }}
              >
                {ev.status}
              </span>
              <span className="text-xs" style={{ color: 'var(--ink)' }}>
                {ev.title} — {ev.message}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
