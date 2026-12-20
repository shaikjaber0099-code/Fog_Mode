import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useFogMode } from '../../context/FogModeContext';
import { useAuth } from '../auth';
import { loadUserJourneys, saveUserJourneys } from './userJourneyStorage';
import { WhereAreYouTravelling } from './WhereAreYouTravelling';

const GUARDED_EMPTY_PATHS = new Set([
  '/',
  '/plan',
  '/book',
  '/alerts',
  '/app',
  '/app/plan',
  '/app/book',
  '/app/alerts',
]);

/**
 * Isolates journeys per authenticated userId (no cross-user sharing or auto-preset).
 * Shows "Where are you travelling?" on home or "Select a journey to begin" on
 * Live/Plan/Book/Alerts until the user picks a journey.
 */
export function EmptyJourneyGuard({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { trips, activeTrip, addTrip, selectTrip, clearAllTrips } = useFogMode();
  const loadedUserRef = useRef<string | null>(null);

  // Hydrate ONLY this user's saved journeys on login / user switch
  useEffect(() => {
    if (!user) return;
    if (loadedUserRef.current === user.id) return;
    loadedUserRef.current = user.id;

    const stored = loadUserJourneys(user.id);
    clearAllTrips();
    if (stored.trips.length > 0) {
      // Re-add in reverse so order stays intact, then select active
      for (let i = stored.trips.length - 1; i >= 0; i--) {
        addTrip(stored.trips[i]);
      }
      if (stored.activeTripId) selectTrip(stored.activeTripId);
    }
  }, [user, clearAllTrips, addTrip, selectTrip]);

  // Persist user's journeys under their own userId whenever trips change
  useEffect(() => {
    if (!user || loadedUserRef.current !== user.id) return;
    saveUserJourneys(user.id, {
      trips,
      activeTripId: activeTrip?.journey.id ?? '',
    });
  }, [user, trips, activeTrip?.journey.id]);

  if (user && trips.length === 0 && GUARDED_EMPTY_PATHS.has(pathname)) {
    const isMainHome = pathname === '/' || pathname === '/app';
    return <WhereAreYouTravelling isMainHome={isMainHome} />;
  }

  return <>{children}</>;
}
