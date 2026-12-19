import { useNavigate } from 'react-router-dom';
import { useFogMode } from '../context/FogModeContext';
import { THEME_LABEL } from '../hooks/useTheme';
import { LOCALE_LABELS, type Locale } from '../i18n/strings';

export function SettingsPage() {
  const navigate = useNavigate();
  const {
    theme,
    handleCycleTheme,
    settings,
    updateSettings,
    replayTour,
    resetDemoData,
    clearAllTrips,
    toast,
  } = useFogMode();

  async function requestNotifPermission() {
    updateSettings({ notifPermissionAsked: true });
    if (typeof Notification === 'undefined') {
      toast('Browser notifications are unavailable here.');
      return;
    }
    const res = await Notification.requestPermission();
    toast(`Notification permission: ${res}`);
  }

  return (
    <div className="mx-auto max-w-[680px] space-y-3">
      <h1 className="fm-heading mb-0 text-2xl">SETTINGS &amp; MORE</h1>

      {/* Quick navigation hub for secondary pages */}
      <section className="fm-card flex flex-wrap gap-2">
        <button type="button" onClick={() => navigate('/trip/new')} className="fm-btn go">
          + Add my trip
        </button>
        <button type="button" onClick={() => navigate('/tickets')} className="fm-btn">
          My tickets
        </button>
        <button type="button" onClick={() => navigate('/history')} className="fm-btn">
          Trip history
        </button>
        <button type="button" onClick={() => navigate('/help')} className="fm-btn">
          Help &amp; FAQ
        </button>
      </section>

      <section className="fm-card space-y-3.5">
        <h2 className="fm-heading">DISPLAY &amp; ACCESSIBILITY</h2>

        <div className="flex items-center justify-between gap-2">
          <div>
            <b className="text-sm">Theme</b>
            <p className="text-xs" style={{ color: 'var(--mute)' }}>
              Current: {THEME_LABEL[theme]}
            </p>
          </div>
          <button type="button" onClick={handleCycleTheme} className="fm-btn">
            Switch theme
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
            Language
            <select
              value={settings.language}
              onChange={(e) => updateSettings({ language: e.target.value as Locale })}
              className="fm-input"
            >
              {(Object.keys(LOCALE_LABELS) as Locale[]).map((code) => (
                <option key={code} value={code}>
                  {LOCALE_LABELS[code]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
            Units
            <select
              value={settings.units}
              onChange={(e) => updateSettings({ units: e.target.value as 'km' | 'mi' })}
              className="fm-input"
            >
              <option value="km">Kilometers (km)</option>
              <option value="mi">Miles (mi)</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={settings.textSize === 'large'}
              onChange={(e) =>
                updateSettings({ textSize: e.target.checked ? 'large' : 'normal' })
              }
              className="h-4 w-4"
            />
            Larger text size
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={settings.fogBoost}
              onChange={(e) => updateSettings({ fogBoost: e.target.checked })}
              className="h-4 w-4"
            />
            Fog / high-contrast mode
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={settings.reduceMotion}
              onChange={(e) => updateSettings({ reduceMotion: e.target.checked })}
              className="h-4 w-4"
            />
            Reduce motion
          </label>
        </div>

        <div>
          <span className="mb-1.5 block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
            Station background scene visibility
          </span>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['off', 'Off'],
                ['subtle', 'Subtle'],
                ['full', 'Full'],
              ] as const
            ).map(([lvl, lbl]) => (
              <button
                key={lvl}
                type="button"
                onClick={() => updateSettings({ sceneLevel: lvl })}
                className={`fm-btn ${settings.sceneLevel === lvl ? 'on' : ''}`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="fm-card space-y-3.5">
        <h2 className="fm-heading">ALERTS &amp; AUDIO</h2>

        <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
          AT RISK safety threshold: +{settings.atRiskThreshold} min conservative buffer
          <input
            type="range"
            min={2}
            max={15}
            value={settings.atRiskThreshold}
            onChange={(e) => updateSettings({ atRiskThreshold: Number(e.target.value) })}
            className="mt-2 w-full accent-[#2F6FDE]"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
            Quiet hours start
            <input
              type="time"
              value={settings.quietHoursStart}
              onChange={(e) => updateSettings({ quietHoursStart: e.target.value })}
              className="fm-input"
            />
          </label>
          <label className="text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
            Quiet hours end
            <input
              type="time"
              value={settings.quietHoursEnd}
              onChange={(e) => updateSettings({ quietHoursEnd: e.target.value })}
              className="fm-input"
            />
          </label>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={settings.soundEnabled}
            onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
            className="h-4 w-4"
          />
          Optional station chime on CRITICAL alerts (OFF by default)
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={settings.hornEnabled}
            onChange={(e) => updateSettings({ hornEnabled: e.target.checked })}
            className="h-4 w-4"
          />
          Optional distant train horn on CRITICAL (OFF by default)
        </label>

        <div className="rounded-xl border p-3 text-xs" style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}>
          <b className="block">Why we ask for notifications</b>
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--mute)' }}>
            Only so Fog Mode can warn you if your first train slips enough to threaten your
            connection. Zero spam, zero marketing.
          </p>
          <button type="button" onClick={requestNotifPermission} className="fm-btn mt-2 text-xs">
            Allow browser notifications
          </button>
        </div>
      </section>

      <section className="fm-card flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            replayTour();
            navigate('/');
          }}
          className="fm-btn"
        >
          Replay tour
        </button>
        <button type="button" onClick={clearAllTrips} className="fm-btn">
          Test empty state
        </button>
        <button type="button" onClick={resetDemoData} className="fm-btn">
          Reset demo data
        </button>
      </section>
    </div>
  );
}
