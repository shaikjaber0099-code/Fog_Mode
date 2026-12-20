import { useState } from 'react';
import { CustomJourneySheet } from './CustomJourneySheet';

export function CustomJourneyButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fm-btn go px-2.5 py-1 text-[11px]"
      >
        Custom journey
      </button>
      <CustomJourneySheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
