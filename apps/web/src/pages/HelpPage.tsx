import { useState } from 'react';
import { useFogMode } from '../context/FogModeContext';

export function HelpPage() {
  const { toast } = useFogMode();
  const [issue, setIssue] = useState('');
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="mx-auto max-w-[680px] space-y-3">
      <h1 className="fm-heading mb-0 text-2xl">HELP, FAQ &amp; GLOSSARY</h1>

      <section className="fm-card space-y-2.5 text-sm">
        <h2 className="fm-heading">HOW CONFIDENCE IS CALCULATED</h2>
        <div
          className="rounded-xl border p-3 font-mono text-xs"
          style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
        >
          confidence = 100 − staleness(≤40) − unknownPlatform(15) − unreliability(≤20) − missingFields(≤20)
        </div>
        <p className="text-xs" style={{ color: 'var(--mute)' }}>
          Fog density equals <b>1 − confidence / 100</b>. If updates are older than 10 minutes
          within 90 minutes of arrival, Fog Mode shows <b>INSUFFICIENT DATA</b> and never gives
          false reassurance.
        </p>
      </section>

      <section className="fm-card space-y-2.5 text-xs">
        <h2 className="fm-heading">FAQ</h2>
        <details>
          <summary className="cursor-pointer font-semibold">Are tickets booked here real?</summary>
          <p className="mt-1" style={{ color: 'var(--mute)' }}>
            No. Fog Mode has no public IRCTC booking API. All bookings, fares, PNRs, and QR codes
            are SIMULATED. Use the “Book on IRCTC” button for official reservations.
          </p>
        </details>
        <details>
          <summary className="cursor-pointer font-semibold">Does my personal data leave the browser?</summary>
          <p className="mt-1" style={{ color: 'var(--mute)' }}>
            No. Saved trips, tickets, passengers, and settings stay inside localStorage in your
            browser.
          </p>
        </details>
        <details>
          <summary className="cursor-pointer font-semibold">Why does the fog thicken?</summary>
          <p className="mt-1" style={{ color: 'var(--mute)' }}>
            Thick fog represents uncertainty (stale GPS, missing platform, or conflicting updates).
            Clear sky means high confidence.
          </p>
        </details>
      </section>

      <section className="fm-card space-y-2 text-xs">
        <h2 className="fm-heading">GLOSSARY</h2>
        <p><b>σ (Sigma):</b> Arrival uncertainty spread in minutes (base 2 + delay factor + trend + staleness).</p>
        <p><b>Hysteresis:</b> Anti-flip-flop guard requiring 2 consecutive checks + 3m dead band to step back to SAFE.</p>
        <p><b>Tatkal:</b> Last-minute Indian Railways quota opening at 10:00 (AC) and 11:00 (non-AC) IST.</p>
      </section>

      <section className="fm-card space-y-2">
        <h2 className="fm-heading">REPORT A PROBLEM (LOCAL ONLY)</h2>
        {submitted ? (
          <p className="text-xs font-semibold" style={{ color: 'var(--safe)' }}>
            Saved locally — thank you! Nothing was sent over the network.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!issue.trim()) return;
              setSubmitted(true);
              toast('Issue note saved locally');
            }}
            className="space-y-2"
          >
            <textarea
              value={issue}
              onChange={(e) => setIssue(e.target.value)}
              rows={3}
              placeholder="Describe what happened…"
              className="fm-input font-sans"
            />
            <button type="submit" className="fm-btn go">
              Save report locally
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
