import { useEffect, useRef } from 'react';
import { useFogMode } from '../../context/FogModeContext';

/**
 * Adds one demo button that calls the EXISTING simulator's addDelay()
 * through a latest-ref so each step uses fresh snap.prevDelay state.
 */
export function SimulateMissedButton() {
  const { addDelay, snap, toast } = useFogMode();
  const addDelayRef = useRef(addDelay);
  const statusRef = useRef(snap.evaluation.status);

  useEffect(() => {
    addDelayRef.current = addDelay;
    statusRef.current = snap.evaluation.status;
  }, [addDelay, snap.evaluation.status]);

  function triggerMissed() {
    if (statusRef.current === 'CRITICAL') {
      document.getElementById('backup-seat-finder')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast('Showing backup seats for missed connection');
      return;
    }

    let steps = 0;
    const step = () => {
      if (statusRef.current === 'CRITICAL' || steps >= 6) {
        document.getElementById('backup-seat-finder')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      steps += 1;
      addDelayRef.current();
      window.setTimeout(step, 140);
    };
    step();
  }

  return (
    <div className="mt-2">
      <button type="button" onClick={triggerMissed} className="fm-btn go text-xs">
        Simulate missed connection (backup seats)
      </button>
    </div>
  );
}
