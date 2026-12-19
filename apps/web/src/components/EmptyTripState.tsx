import { useNavigate } from 'react-router-dom';

export function EmptyTripState({ onLoadDemo }: { onLoadDemo: () => void }) {
  const navigate = useNavigate();

  return (
    <section className="fm-card mx-auto max-w-[560px] py-10 text-center">
      <svg
        width="160"
        height="76"
        viewBox="0 0 160 76"
        className="mx-auto mb-3 opacity-80"
        aria-hidden="true"
      >
        <ellipse cx="48" cy="30" rx="38" ry="14" fill="var(--line)" opacity="0.65" />
        <ellipse cx="106" cy="24" rx="40" ry="13" fill="var(--line)" opacity="0.5" />
        <line x1="12" y1="62" x2="148" y2="62" stroke="var(--mute)" strokeWidth="2.5" strokeDasharray="6 5" />
        <rect x="44" y="38" width="66" height="20" rx="6" fill="var(--ink)" />
        <rect x="52" y="43" width="12" height="7" rx="1.5" fill="var(--bg)" opacity="0.85" />
        <rect x="69" y="43" width="12" height="7" rx="1.5" fill="var(--bg)" opacity="0.85" />
        <rect x="86" y="43" width="12" height="7" rx="1.5" fill="var(--bg)" opacity="0.85" />
        <circle cx="56" cy="60" r="4" fill="var(--info)" />
        <circle cx="98" cy="60" r="4" fill="var(--info)" />
      </svg>
      <h2 className="fm-heading text-xl">No active trips yet</h2>
      <p className="mx-auto max-w-sm text-sm" style={{ color: 'var(--mute)' }}>
        Add your first two-leg train connection and Fog Mode will guard your platform transfer.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => navigate('/trip/new')} className="fm-btn go">
          Add your first trip
        </button>
        <button type="button" onClick={onLoadDemo} className="fm-btn">
          Load hero demo
        </button>
      </div>
    </section>
  );
}
