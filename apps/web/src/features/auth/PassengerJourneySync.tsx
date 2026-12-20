import { useEffect, useRef } from 'react';
import { useFogMode } from '../../context/FogModeContext';
import { opsStore } from '../../services/opsStore';
import { useAuth } from './AuthContext';

/**
 * Zero-UI subscription hook that:
 * 1. Scopes user journey snapshot under fogv2_user_<userId>
 * 2. Registers/updates the passenger's active journey in shared opsStore
 *    immediately (< 5s) so the Admin Control Centre sees it live.
 * 3. Polls admin-injected train delays every 5s so passenger Live/Alerts update.
 */
export function PassengerJourneySync() {
  const { user } = useAuth();
  const { journey, trips, snap, settings, addDelay } = useFogMode();
  const lastInjectedRef = useRef<number>(0);

  // Persist user-scoped snapshot
  useEffect(() => {
    if (!user) return;
    try {
      localStorage.setItem(
        `fogv2_user_${user.id}`,
        JSON.stringify({
          journeyId: journey.id,
          status: snap.evaluation.status,
          atRiskThreshold: settings.atRiskThreshold,
          updatedAtUtc: new Date().toISOString(),
        }),
      );
    } catch {
      // Ignore quota errors
    }
  }, [user, journey.id, snap.evaluation.status, settings.atRiskThreshold]);

  // Register active journey to shared opsStore immediately on change
  useEffect(() => {
    if (!user || trips.length === 0) return;
    opsStore.registerPassengerJourney({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      journey,
      evaluation: snap.evaluation,
    });
  }, [
    user,
    trips.length,
    journey,
    snap.evaluation.status,
    snap.evaluation.delayMinutes,
    snap.evaluation.nominalBufferMinutes,
  ]);

  // Poll admin-injected train delay overrides every 5s so passenger sees admin delay actions live
  useEffect(() => {
    if (!user) return;
    const checkOverrides = () => {
      const local = opsStore.getLocalSnapshot();
      const match = local.trains.find((t) => t.trainNo === journey.trainA.trainNo);
      if (match && match.delayMinutes > (snap.prevDelay ?? 0) && match.delayMinutes > lastInjectedRef.current) {
        lastInjectedRef.current = match.delayMinutes;
        addDelay();
      }
    };
    const id = window.setInterval(checkOverrides, 5000);
    return () => window.clearInterval(id);
  }, [user, journey.trainA.trainNo, snap.prevDelay, addDelay]);

  return null;
}
