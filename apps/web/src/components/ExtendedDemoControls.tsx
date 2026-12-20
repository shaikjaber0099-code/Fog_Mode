import { useNavigate } from 'react-router-dom';
import { fmtMinutes, useFogMode } from '../context/FogModeContext';
import { useNetworkExtension } from '../context/NetworkExtensionContext';
import { CustomJourneyButton } from '../features/custom-journey';

export function ExtendedDemoControls() {
  const navigate = useNavigate();
  const { toast } = useFogMode();
  const {
    controls,
    updateControls,
    resetControls,
    shuffleExtraDay,
    effectiveNowMin,
    extraAlerts,
  } = useNetworkExtension();

  return (
    <section className="fm-card mt-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="fm-heading mb-0">EXTENDED NETWORK CONTROLS</h3>
        <span
          className="rounded-full px-2 py-0.5 font-mono text-[9px] font-bold"
          style={{ background: '#E8A317', color: '#1b1400' }}
        >
          SIMULATED · AVAILABILITY NOT VERIFIED
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
        <button
          type="button"
          className={`fm-btn ${controls.denseNorthernFog ? 'on' : ''}`}
          onClick={() => {
            const next = !controls.denseNorthernFog;
            updateControls({ denseNorthernFog: next });
            toast(next ? 'Dense northern fog enabled (DEL/CNB/LKO/ASR)' : 'Dense northern fog cleared');
          }}
        >
          Dense northern fog: {controls.denseNorthernFog ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          className={`fm-btn ${controls.forcedPlatformChange ? 'on' : ''}`}
          onClick={() => {
            const next = !controls.forcedPlatformChange;
            updateControls({ forcedPlatformChange: next });
            toast(next ? 'Platform change injected on upcoming train' : 'Platform change cleared');
          }}
        >
          Platform change: {controls.forcedPlatformChange ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          className={`fm-btn ${controls.outerSignalHold ? 'on' : ''}`}
          onClick={() => {
            const next = !controls.outerSignalHold;
            updateControls({ outerSignalHold: next });
            toast(next ? 'Outer signal hold (+11m non-VB trains)' : 'Outer signal hold cleared');
          }}
        >
          Outer signal hold: {controls.outerSignalHold ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          className={`fm-btn ${controls.cancelTrainB ? 'on' : ''}`}
          onClick={() => {
            const next = !controls.cancelTrainB;
            updateControls({ cancelTrainB: next });
            toast(next ? 'Simulated cancellation active for Train B' : 'Train B restored');
          }}
        >
          Cancel Train B: {controls.cancelTrainB ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          className={`fm-btn ${controls.busyStationConflict ? 'on' : ''}`}
          onClick={() => {
            const next = !controls.busyStationConflict;
            updateControls({ busyStationConflict: next });
            toast(next ? 'Busy station conflicts highlighted in red' : 'Conflicts auto-resolved');
          }}
        >
          Busy station: {controls.busyStationConflict ? 'ON' : 'OFF'}
        </button>

        <button type="button" className="fm-btn" onClick={shuffleExtraDay}>
          Shuffle extra day
        </button>
        <button type="button" className="fm-btn" onClick={resetControls}>
          Reset extras
        </button>
      </div>

      <div className="grid gap-3 border-t pt-3 sm:grid-cols-2" style={{ borderColor: 'var(--line)' }}>
        <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
          Heavy fog (+{controls.heavyFogExtraMin} min)
          <input
            type="range"
            min={0}
            max={60}
            step={5}
            value={controls.heavyFogExtraMin}
            onChange={(e) => updateControls({ heavyFogExtraMin: Number(e.target.value) })}
            className="mt-1.5 w-full accent-[#E8A317]"
          />
        </label>

        <div className="text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
          Jump to time (clock now: <span className="font-mono">{fmtMinutes(effectiveNowMin)} IST</span>)
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {[
              ['06:00', 6 * 60],
              ['12:00', 12 * 60],
              ['17:00', 17 * 60],
              ['22:00', 22 * 60],
            ].map(([label, target]) => (
              <button
                key={label}
                type="button"
                className="fm-btn px-2 py-1 text-[11px]"
                onClick={() => {
                  const base = effectiveNowMin - controls.timeOffsetMin;
                  updateControls({ timeOffsetMin: Number(target) - base });
                  toast(`Jumped network view to ${label} IST`);
                }}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="fm-btn px-2 py-1 text-[11px]"
              onClick={() => updateControls({ timeOffsetMin: 0 })}
            >
              Sync clock
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[11px]" style={{ borderColor: 'var(--line)', color: 'var(--mute)' }}>
        <span>
          Active extra alerts: <b style={{ color: 'var(--ink)' }}>{extraAlerts.length}</b> (seed {controls.extraSeed})
        </span>
        <div className="flex flex-wrap gap-2">
          <CustomJourneyButton />
          <button type="button" className="fm-btn px-2.5 py-1 text-[11px]" onClick={() => navigate('/stations')}>
            Open all stations
          </button>
          <button type="button" className="fm-btn px-2.5 py-1 text-[11px]" onClick={() => navigate('/station/NDLS')}>
            New Delhi (NDLS)
          </button>
          <button type="button" className="fm-btn px-2.5 py-1 text-[11px]" onClick={() => navigate('/station/CNB')}>
            Kanpur (CNB)
          </button>
        </div>
      </div>
    </section>
  );
}
