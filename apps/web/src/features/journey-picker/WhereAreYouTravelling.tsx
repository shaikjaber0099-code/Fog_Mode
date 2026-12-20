import { useState } from 'react';
import { makeHeroJourney, useFogMode } from '../../context/FogModeContext';
import { CustomJourneySheet } from '../custom-journey';

export function WhereAreYouTravelling({
  isMainHome,
}: {
  isMainHome: boolean;
}) {
  const { addTrip } = useFogMode();
  const [pickerOpen, setPickerOpen] = useState(isMainHome);

  function loadSample() {
    addTrip({
      journey: makeHeroJourney(),
      alertChannel: 'in_app',
      luggageExtraMinutes: 0,
      knownPlatform: false,
      label: 'SC → BZA → MAS (12728 → 12622)',
    });
  }

  return (
    <div className="mx-auto max-w-[640px] py-6">
      <section className="fm-card p-6 text-center">
        <span
          className="inline-block rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold"
          style={{ background: '#E8A317', color: '#1b1400' }}
        >
          SIMULATED · AVAILABILITY NOT VERIFIED
        </span>

        <h1
          className="mt-3 text-3xl font-bold"
          style={{ fontFamily: "'Barlow Condensed', sans-serif", color: 'var(--ink)' }}
        >
          {isMainHome ? 'Where are you travelling?' : 'Select a journey to begin'}
        </h1>

        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed" style={{ color: 'var(--mute)' }}>
          {isMainHome
            ? 'Choose your boarding station, interchange, destination, and both trains to start monitoring connection risk in the fog.'
            : 'Pick your two-leg train connection to unlock Live tracking, Plan map, Backup Seat Finder, and Alerts.'}
        </p>

        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="fm-btn go px-4 py-2 text-xs"
          >
            {isMainHome ? 'Choose my journey' : 'Open journey picker'}
          </button>

          <button
            type="button"
            onClick={loadSample}
            className="fm-btn px-4 py-2 text-xs"
          >
            Sample journey (SC → BZA → MAS)
          </button>
        </div>
      </section>

      <CustomJourneySheet open={pickerOpen} onClose={() => setPickerOpen(false)} />
    </div>
  );
}
