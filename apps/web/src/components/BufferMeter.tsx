import { formatSignedMinutes } from '@fog-mode/shared';

interface BufferMeterProps {
  best: number | null;
  nominal: number | null;
  conservative: number | null;
  safetyMargin?: number;
}

const pct = (x: number) => `${((Math.max(-30, Math.min(30, x)) + 30) / 60) * 100}%`;

export function BufferMeter({ best, nominal, conservative }: BufferMeterProps) {
  const has = best !== null && nominal !== null && conservative !== null;

  return (
    <div>
      <div className="fm-meter">
        <u style={{ left: '50%' }}>0</u>
        {has && (
          <>
            <i className="b" style={{ left: pct(best) }} title={`Best: ${formatSignedMinutes(best)}`} />
            <i style={{ left: pct(nominal) }} title={`Likely: ${formatSignedMinutes(nominal)}`} />
            <i
              className="c"
              style={{ left: pct(conservative) }}
              title={`Cautious: ${formatSignedMinutes(conservative)}`}
            />
          </>
        )}
      </div>
      <div
        className="flex justify-between font-mono text-[11px] font-medium tabular"
        style={{ color: 'var(--mute)' }}
      >
        <span>cautious {formatSignedMinutes(conservative)}</span>
        <span>likely {formatSignedMinutes(nominal)}</span>
        <span>best {formatSignedMinutes(best)}</span>
      </div>
    </div>
  );
}
