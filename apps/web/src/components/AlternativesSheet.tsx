import { formatIstTime, type AlternativeTrain } from '@fog-mode/shared';

interface AlternativesSheetProps {
  open: boolean;
  onClose: () => void;
  alternatives: AlternativeTrain[];
  fromCode?: string;
  toCode?: string;
  disclaimer?: string;
}

const CHIP_COLORS = {
  Comfortable: { bg: 'var(--safe)', color: '#fff' },
  Tight: { bg: 'var(--risk)', color: '#1b1400' },
  Unlikely: { bg: 'var(--crit)', color: '#fff' },
};

/**
 * Spring bottom sheet styled identically to the reference HTML (#sheet).
 */
export function AlternativesSheet({
  open,
  onClose,
  alternatives,
  fromCode = 'VIJAYAWADA',
  toCode = 'CHENNAI',
  disclaimer,
}: AlternativesSheetProps) {
  return (
    <>
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-[28] bg-black/30 backdrop-blur-[1px]"
          aria-hidden="true"
        />
      )}
      <section
        role="dialog"
        aria-modal={open}
        aria-label="Next connecting trains"
        className="fixed inset-x-0 bottom-0 z-[30] mx-auto w-full max-w-[520px] rounded-t-[20px] border px-4 pt-2.5 shadow-2xl"
        style={{
          background: 'var(--card)',
          borderColor: 'var(--line)',
          paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
          transform: open ? 'translateY(0)' : 'translateY(108%)',
          transition: 'transform 0.5s cubic-bezier(0.2, 1.1, 0.3, 1)',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close alternatives sheet"
          className="mx-auto mb-2.5 block h-[5px] w-[44px] rounded-full"
          style={{ background: 'var(--line)' }}
        />
        <h3 className="fm-heading">
          NEXT TRAINS · {fromCode} → {toCode}
        </h3>

        <div className="max-h-[55vh] overflow-y-auto">
          {alternatives.length === 0 ? (
            <p className="py-6 text-center text-xs" style={{ color: 'var(--mute)' }}>
              No later departures found in the next 8 hours.
            </p>
          ) : (
            alternatives.map((alt) => {
              const chip = CHIP_COLORS[alt.feasibility];
              return (
                <div
                  key={`${alt.trainNo}-${alt.departureUtc}`}
                  className="flex items-center gap-2.5 border-t py-2.5"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <div
                    className="w-14 shrink-0 font-mono text-[12px] font-semibold tabular"
                    style={{ color: 'var(--mute)' }}
                  >
                    {alt.trainNo}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
                      {alt.trainName}
                    </div>
                    <div className="font-mono text-[11px] tabular" style={{ color: 'var(--mute)' }}>
                      dep {formatIstTime(alt.departureUtc)} → arr {formatIstTime(alt.arrivalUtc)} ·{' '}
                      {alt.verificationLabel}
                    </div>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold"
                    style={{ background: chip.bg, color: chip.color }}
                  >
                    {alt.feasibility}
                  </span>
                </div>
              );
            })
          )}
        </div>

        <p className="mt-2 text-[11px]" style={{ color: 'var(--mute)' }}>
          {disclaimer ?? 'SIMULATED timetable. Availability not verified. No booking.'}
        </p>
      </section>
    </>
  );
}
