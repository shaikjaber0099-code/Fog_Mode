import { Moon, ShieldAlert, Sun } from 'lucide-react';
import {
  type AlertChannel,
  type Journey,
  type ProviderHealth,
  type WalkingPace,
} from '@fog-mode/shared';
import { StatusBadge } from '../components/StatusBadge';

interface SettingsScreenProps {
  journey: Journey;
  journeys: Journey[];
  providerHealth: ProviderHealth | null;
  dark: boolean;
  onToggleTheme: () => void;
  onUpdatePreferences: (patch: Partial<Journey['preferences']>) => Promise<void>;
  onSelectJourney: (id: string) => void;
}

/**
 * Screen 8: Settings, honest data-source disclosure, how Fog Mode decides,
 * and compact P2 Operations overview.
 */
export function SettingsScreen({
  journey,
  journeys,
  providerHealth,
  dark,
  onToggleTheme,
  onUpdatePreferences,
  onSelectJourney,
}: SettingsScreenProps) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-board text-3xl font-bold uppercase tracking-wide text-ink">
          Settings & Transparency
        </h1>
        <p className="text-xs text-steel">
          How Fog Mode evaluates connections, handles patchy data, and discloses simulation limits.
        </p>
      </div>

      {/* Theme & Preferences */}
      <section className="ticket-card space-y-4 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-ink">Theme: {dark ? 'Night Platform' : 'Platform at Dawn'}</h2>
            <p className="text-xs text-steel">Switch between crisp mist-white dawn and dark lamp-glow night mode.</p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-borderline bg-mist px-4 text-xs font-semibold text-ink"
          >
            {dark ? <Sun className="h-4 w-4 text-[#E8A317]" /> : <Moon className="h-4 w-4" />}
            {dark ? 'Dawn' : 'Night'}
          </button>
        </div>

        <div className="grid gap-3 border-t border-borderline pt-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-medium text-steel">
            Walking pace
            <select
              value={journey.preferences.pace}
              onChange={(e) => onUpdatePreferences({ pace: e.target.value as WalkingPace })}
              className="min-h-[44px] w-full rounded-xl border border-borderline bg-mist px-3 text-sm text-ink"
            >
              <option value="relaxed">Relaxed (×1.25)</option>
              <option value="normal">Normal (×1.00)</option>
              <option value="quick">Quick (×0.85)</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-steel">
            Alert channel
            <select
              value={journey.preferences.alertChannel}
              onChange={(e) => onUpdatePreferences({ alertChannel: e.target.value as AlertChannel })}
              className="min-h-[44px] w-full rounded-xl border border-borderline bg-mist px-3 text-sm text-ink"
            >
              <option value="email_and_app">Email (SNS) + In-app</option>
              <option value="in_app_only">In-app only</option>
            </select>
          </label>
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl bg-mist px-3.5 py-2">
          <span className="text-xs font-semibold text-ink">Step-free route (lifts / ramps)</span>
          <input
            type="checkbox"
            checked={journey.preferences.needsStepFree}
            onChange={(e) => onUpdatePreferences({ needsStepFree: e.target.checked })}
            className="h-5 w-5 accent-[#0E1B2C]"
          />
        </label>
      </section>

      {/* Honest Data Sources */}
      <section className="ticket-card space-y-2.5 p-5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#E8A317]" />
          <h2 className="font-board text-xl font-bold uppercase tracking-wide text-ink">
            Data-Source Honesty
          </h2>
        </div>
        <ul className="space-y-1.5 text-xs leading-relaxed text-steel">
          <li>• No ticket booking and no seat availability claims. Alternatives always state “Availability not verified.”</li>
          <li>• No claim of official live Indian Railways data unless an authorized API provider is configured.</li>
          <li>• No trained ML model. Uncertainty uses transparent, deterministic rules you can inspect on the live screen.</li>
        </ul>
        {providerHealth && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ink/[0.04] p-3 font-mono text-[11px] text-ink">
            <span>{providerHealth.displayName}</span>
            <span>
              Health: <strong>{providerHealth.status.toUpperCase()}</strong> ({Math.round(providerHealth.successRate * 100)}%)
            </span>
          </div>
        )}
      </section>

      {/* How Fog Mode decides */}
      <section className="ticket-card space-y-2.5 p-5">
        <h2 className="font-board text-xl font-bold uppercase tracking-wide text-ink">
          How Fog Mode Decides
        </h2>
        <div className="space-y-2 font-mono text-[11px] text-ink">
          <div className="rounded-lg bg-ink/[0.04] p-2.5">
            σ = 2 + 0.1 × delay + trend(+3) + staleness(up to +10)
          </div>
          <div className="rounded-lg bg-ink/[0.04] p-2.5">
            Best buffer = TrainB − (ETA − σ + minWalk) · Conservative = TrainB − (ETA + 1.5σ + maxWalk)
          </div>
          <div className="rounded-lg bg-ink/[0.04] p-2.5">
            Confidence = 100 − staleness(≤40) − unknownPF(15) − unreliability(≤20) − missing(≤20)
          </div>
          <div className="rounded-lg bg-ink/[0.04] p-2.5">
            Fog density = 1 − confidence / 100 · Hysteresis: +3m dead band, 2 checks to recover
          </div>
        </div>
      </section>

      {/* Stretch Operations Overview (all active journeys) */}
      <section className="ticket-card space-y-2.5 p-5">
        <h2 className="font-board text-xl font-bold uppercase tracking-wide text-ink">
          Active Journeys ({journeys.length})
        </h2>
        <div className="space-y-2">
          {journeys.map((j) => (
            <button
              key={j.id}
              type="button"
              onClick={() => onSelectJourney(j.id)}
              className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                j.id === journey.id
                  ? 'border-ink bg-ink/5'
                  : 'border-borderline hover:bg-ink/[0.03]'
              }`}
            >
              <div>
                <p className="font-semibold text-ink">
                  {j.trainA.fromCode} → {j.interchangeCode} → {j.trainB.toCode}
                </p>
                <p className="font-mono text-[10px] text-steel">
                  {j.trainA.trainNo} → {j.trainB.trainNo} · {j.suppressedAlertCount} suppressed
                </p>
              </div>
              <StatusBadge status={j.status} size="sm" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
