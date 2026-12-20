import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { getIstDateString } from '@fog-mode/shared';
import { IRCTC_URL } from '../../config/irctc';
import type { Passenger } from '../../utils/extras';

interface IrctcContinueActionProps {
  trainNo: string;
  trainName: string;
  fromCode: string;
  toCode: string;
  departureUtc: string;
  travelClass: string;
  passengers: Passenger[];
  onBack: () => void;
  onToast: (msg: string) => void;
}

export function IrctcContinueAction({
  trainNo,
  trainName,
  fromCode,
  toCode,
  departureUtc,
  travelClass,
  passengers,
  onBack,
  onToast,
}: IrctcContinueActionProps) {
  const [opened, setOpened] = useState(false);

  const dateStr = getIstDateString(departureUtc);
  const paxNames = passengers.map((p) => `${p.name} (${p.age}/${p.gender})`).join(', ');
  const summaryText = [
    `Train: ${trainNo} ${trainName}`,
    `Route: ${fromCode} -> ${toCode}`,
    `Date: ${dateStr}`,
    `Class: ${travelClass}`,
    `Passengers (${passengers.length}): ${paxNames}`,
  ].join('\n');

  function handleContinueClick() {
    try {
      navigator.clipboard?.writeText(summaryText)?.catch(() => {});
    } catch {
      // Ignore clipboard failures silently
    }
    onToast('Booking details copied. Search this train on IRCTC.');
    setOpened(true);
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-between border-t pt-3" style={{ borderColor: 'var(--line)' }}>
        <button type="button" onClick={onBack} className="fm-btn">
          Back
        </button>
        <a
          href={IRCTC_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleContinueClick}
          className="fm-btn go inline-flex items-center gap-1.5"
        >
          <span>Continue on IRCTC</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      {opened && (
        <div
          className="rounded-xl border p-3 text-xs space-y-2"
          style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        >
          <div className="font-semibold">
            You opened IRCTC. Fog Mode does not book tickets or take payments.
          </div>
          <div className="font-mono text-[11px] space-y-0.5" style={{ color: 'var(--mute)' }}>
            <div>Train: {trainNo} · {trainName}</div>
            <div>Route: {fromCode} → {toCode} · Date: {dateStr}</div>
            <div>Class: {travelClass} · Passengers ({passengers.length}): {paxNames}</div>
          </div>
          <button
            type="button"
            onClick={() => setOpened(false)}
            className="fm-btn px-2.5 py-1 text-[11px]"
          >
            Back to Fog Mode
          </button>
        </div>
      )}
    </div>
  );
}
