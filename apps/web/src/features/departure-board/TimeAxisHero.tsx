import { formatIstTime } from '@fog-mode/shared';
import { useFogMode } from '../../context/FogModeContext';
import { TicketCard, Tag } from '../../design-system';
import { useJourneyLifecycle } from '../journey-lifecycle';

function SplitFlapValue({ value }: { value: string }) {
  return (
    <span className="db-mono inline-flex items-baseline gap-[1px] text-[44px] font-bold leading-none">
      {value.split('').map((ch, idx) => (
        <span
          key={`${idx}-${ch}`}
          className="db-flap-digit inline-block rounded-[2px] border px-1 py-0.5"
          style={{
            borderColor: 'var(--db-rule)',
            background: 'var(--db-paper)',
            animationDelay: `${idx * 35}ms`,
          }}
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

export function TimeAxisHero() {
  const { journey, snap, simClockText } = useFogMode();
  const { elapsed, maxElapsed } = useJourneyLifecycle();

  const ev = snap.evaluation;
  const status = ev.status;
  const spare = Math.round(ev.conservativeBufferMinutes ?? 0);
  const spareText = `${spare >= 0 ? '+' : '-'}${Math.abs(spare)}m`;
  const delayMin = Math.round(ev.delayMinutes ?? 0);

  const bestMs = ev.bestArrivalUtc ? Date.parse(ev.bestArrivalUtc) : Date.parse(journey.trainA.scheduledArrivalUtc);
  const estMs = ev.estimatedArrivalUtc ? Date.parse(ev.estimatedArrivalUtc) : bestMs;
  const consMs = ev.conservativeArrivalUtc ? Date.parse(ev.conservativeArrivalUtc) : estMs;
  const depBMs = Date.parse(journey.trainB.scheduledDepartureUtc);
  const transferMin = ev.transfer.maxMinutes;

  // Axis span: from 30m before Train A scheduled arrival to 30m after Train B departure
  const anchorStart = Math.min(Date.parse(journey.trainA.scheduledArrivalUtc), bestMs) - 20 * 60_000;
  const anchorEnd = Math.max(depBMs + 25 * 60_000, consMs + 15 * 60_000);
  const span = Math.max(60 * 60_000, anchorEnd - anchorStart);
  const pct = (ms: number) => Math.max(0, Math.min(100, ((ms - anchorStart) / span) * 100));

  const bandLeft = pct(bestMs);
  const bandRight = pct(consMs);
  const bandWidth = Math.max(6, bandRight - bandLeft);
  const depLinePct = pct(depBMs);
  const transferStartPct = pct(depBMs - transferMin * 60_000);
  const transferWidthPct = Math.max(2, depLinePct - transferStartPct);

  const overlapStart = Math.max(bandLeft, transferStartPct);
  const overlapEnd = Math.min(bandLeft + bandWidth, depLinePct + 1);
  const hasOverlap = overlapEnd > overlapStart;

  const statusTone = status === 'CRITICAL' ? 'critical' : status === 'AT_RISK' ? 'risk' : 'safe';
  const statusColor =
    status === 'CRITICAL' ? 'var(--db-red)' : status === 'AT_RISK' ? 'var(--db-amber)' : 'var(--db-green)';

  // Train A progress dot along 3-stop route line
  const trainDotPct = Math.max(6, Math.min(50, 6 + (elapsed / Math.max(1, maxElapsed)) * 44));

  return (
    <TicketCard
      stubLabel="LEG A"
      stubCode={journey.trainA.trainNo}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="db-mono" style={{ color: 'var(--db-muted)' }}>
            SIM CLOCK {simClockText} IST · DELAY +{delayMin}m
          </span>
          <div className="flex items-center gap-2">
            {(status === 'AT_RISK' || status === 'CRITICAL') && (
              <span key={status} className="db-stamp text-[12px]" style={{ color: statusColor }}>
                {status.replace('_', ' ')}
              </span>
            )}
            <Tag tone={statusTone} leftBar>
              {status}
            </Tag>
          </div>
        </div>
      }
    >
      <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <h2 className="db-display text-[20px] font-bold" style={{ color: 'var(--db-ink)' }}>
              {journey.trainA.fromCode} → {journey.interchangeCode} → {journey.trainB.toCode}
            </h2>
            <span className="db-mono text-[12px]" style={{ color: 'var(--db-muted)' }}>
              {journey.trainA.trainName} → {journey.trainB.trainNo}
            </span>
          </div>

          {/* 3-stop route line with moving Train A dot */}
          <div className="relative my-3 flex items-center justify-between px-1">
            <div
              className="absolute left-2 right-2 top-1/2 h-[2px] -translate-y-1/2"
              style={{ background: 'var(--db-rule)' }}
            />
            <span
              className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-all duration-300 ease-out"
              style={{
                left: `${trainDotPct}%`,
                background: 'var(--db-accent)',
                borderColor: 'var(--db-card)',
              }}
              title="Train A simulated position"
            />
            {[journey.trainA.fromCode, journey.interchangeCode, journey.trainB.toCode].map((code) => (
              <span
                key={code}
                className="db-mono relative z-10 rounded-[2px] border px-1.5 py-0.5 text-[11px] font-semibold"
                style={{
                  background: 'var(--db-card)',
                  borderColor: 'var(--db-rule)',
                  color: 'var(--db-ink)',
                }}
              >
                {code}
              </span>
            ))}
          </div>

          {/* TIME AXIS: feathered fog ETA band vs hatched transfer zone & crisp Train B departure line */}
          <div className="mt-2">
            <div className="mb-1 flex items-center justify-between text-[11px]" style={{ color: 'var(--db-muted)' }}>
              <span className="db-mono">
                A ETA {ev.bestArrivalUtc ? formatIstTime(ev.bestArrivalUtc) : '--:--'}–
                {ev.conservativeArrivalUtc ? formatIstTime(ev.conservativeArrivalUtc) : '--:--'}
              </span>
              <span className="db-mono">
                B DEP {formatIstTime(journey.trainB.scheduledDepartureUtc)}
              </span>
            </div>

            <div
              className="relative h-8 w-full overflow-hidden rounded-[2px] border"
              style={{ borderColor: 'var(--db-rule)', background: 'var(--db-paper)' }}
              aria-label="Time axis showing Train A fog uncertainty band against Train B departure"
            >
              {/* Hatched platform-change window */}
              <div
                className="absolute bottom-0 top-0"
                style={{
                  left: `${transferStartPct}%`,
                  width: `${transferWidthPct}%`,
                  backgroundImage:
                    'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(107,111,115,0.2) 4px, rgba(107,111,115,0.2) 8px)',
                }}
                title={`Platform-change window: ${transferMin} min`}
              />

              {/* Feathered fog arrival band */}
              <div
                className="absolute bottom-1 top-1 rounded-[2px] transition-all duration-300 ease-out"
                style={{
                  left: `${bandLeft}%`,
                  width: `${bandWidth}%`,
                  background:
                    'linear-gradient(90deg, rgba(11,61,145,0.18), rgba(11,61,145,0.55) 50%, rgba(11,61,145,0.18))',
                }}
              />

              {/* Status-colored overlap */}
              {hasOverlap && (
                <div
                  className="absolute bottom-1 top-1 opacity-75 transition-all duration-300 ease-out"
                  style={{
                    left: `${overlapStart}%`,
                    width: `${overlapEnd - overlapStart}%`,
                    background: statusColor,
                  }}
                />
              )}

              {/* Crisp Train B departure line */}
              <div
                className="absolute bottom-0 top-0 w-[2px]"
                style={{ left: `${depLinePct}%`, background: 'var(--db-ink)' }}
              />
            </div>
          </div>
        </div>

        {/* Split-flap spare minutes */}
        <div className="flex flex-col items-start md:items-end">
          <span className="db-display text-[12px]" style={{ color: 'var(--db-muted)' }}>
            SPARE MINUTES
          </span>
          <SplitFlapValue value={spareText} />
        </div>
      </div>
    </TicketCard>
  );
}
