import { useEffect, useRef } from 'react';
import { useFogMode } from '../../context/FogModeContext';
import { buildSavedTripFromCustom, journeyStore } from './journeyStore';

/**
 * Restores the last selected custom journey on page reload if it was persisted
 * in localStorage under fogv2_custom_journey.
 */
export function CustomJourneyHydrator() {
  const { trips, journey, addTrip, selectTrip } = useFogMode();
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    const saved = journeyStore.getCustom();
    if (!saved) return;
    const existing = trips.find((t) => t.journey.id === saved.id);
    if (existing) {
      if (journey.id !== saved.id) selectTrip(saved.id);
    } else {
      addTrip(buildSavedTripFromCustom(saved));
    }
  }, [trips, journey.id, addTrip, selectTrip]);

  return null;
}
