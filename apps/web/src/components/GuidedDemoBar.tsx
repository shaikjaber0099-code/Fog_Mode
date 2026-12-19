import { useFogMode } from '../context/FogModeContext';

export function GuidedDemoBar() {
  const { guidedDemo, stopGuidedDemo } = useFogMode();
  if (!guidedDemo.active) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[64px] left-1/2 z-[42] w-[min(640px,calc(100vw-24px))] -translate-x-1/2 rounded-2xl border p-3 shadow-2xl md:bottom-4"
      style={{
        background: '#0E1B2C',
        borderColor: '#E8A317',
        color: '#F4EBD0',
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="rounded bg-[#E8A317] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#1b1400]">
              GUIDED DEMO · 60s
            </span>
          </div>
          <p className="mt-1 text-xs font-medium leading-snug text-white">{guidedDemo.caption}</p>
        </div>
        <button
          type="button"
          onClick={stopGuidedDemo}
          className="shrink-0 rounded-lg border border-white/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
        >
          Stop
        </button>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
        <div
          className="h-full rounded-full bg-[#E8A317] transition-all duration-700"
          style={{ width: `${guidedDemo.progress}%` }}
        />
      </div>
    </div>
  );
}
