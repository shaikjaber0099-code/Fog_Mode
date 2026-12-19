import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFogMode } from '../context/FogModeContext';

interface CmdItem {
  id: string;
  label: string;
  hint: string;
  run: () => void;
}

/**
 * Ctrl+K Command Palette + `?` keyboard shortcut help + `g l/p/a/b/t/s/h` chords.
 */
export function CommandPalette() {
  const navigate = useNavigate();
  const { startGuidedDemo, replayTour, handleCycleTheme, restart } = useFogMode();
  const [open, setOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [query, setQuery] = useState('');
  const gPendingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const items = useMemo<CmdItem[]>(
    () => [
      { id: 'live', label: 'Go to Live', hint: 'g l', run: () => navigate('/') },
      { id: 'plan', label: 'Go to Plan & Map', hint: 'g p', run: () => navigate('/plan') },
      { id: 'book', label: 'Book alternative train (SIMULATED)', hint: 'g b', run: () => navigate('/book') },
      { id: 'alerts', label: 'Go to Alerts', hint: 'g a', run: () => navigate('/alerts') },
      { id: 'trip-new', label: 'Add my trip', hint: '/trip/new', run: () => navigate('/trip/new') },
      { id: 'tickets', label: 'My tickets (SIMULATED)', hint: '/tickets', run: () => navigate('/tickets') },
      { id: 'history', label: 'Trip history & minutes saved', hint: '/history', run: () => navigate('/history') },
      { id: 'settings', label: 'Settings & preferences', hint: '/settings', run: () => navigate('/settings') },
      { id: 'help', label: 'Help, FAQ & confidence math', hint: '/help', run: () => navigate('/help') },
      { id: 'guided', label: 'Start 60s Guided Demo', hint: 'action', run: () => startGuidedDemo((p) => navigate(p)) },
      { id: 'tour', label: 'Replay onboarding tour', hint: 'action', run: () => replayTour() },
      { id: 'theme', label: 'Cycle theme (Dawn / Night / Signal)', hint: 'action', run: () => handleCycleTheme() },
      { id: 'restart', label: 'Restart simulation clock (17:00)', hint: 'action', run: () => restart() },
    ],
    [navigate, startGuidedDemo, replayTour, handleCycleTheme, restart],
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
        setHelpOpen(false);
        return;
      }

      if (e.key === 'Escape') {
        setOpen(false);
        setHelpOpen(false);
        return;
      }

      if (typing) return;

      if (e.key === '?') {
        e.preventDefault();
        setHelpOpen((v) => !v);
        return;
      }

      if (e.key.toLowerCase() === 'g') {
        gPendingRef.current = true;
        window.setTimeout(() => {
          gPendingRef.current = false;
        }, 900);
        return;
      }

      if (gPendingRef.current) {
        gPendingRef.current = false;
        const k = e.key.toLowerCase();
        if (k === 'l') navigate('/');
        else if (k === 'p') navigate('/plan');
        else if (k === 'a') navigate('/alerts');
        else if (k === 'b') navigate('/book');
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const filtered = items.filter(
    (it) =>
      it.label.toLowerCase().includes(query.toLowerCase()) ||
      it.hint.toLowerCase().includes(query.toLowerCase()),
  );

  if (!open && !helpOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-black/45 p-4 pt-20 backdrop-blur-[2px]"
      onClick={() => {
        setOpen(false);
        setHelpOpen(false);
      }}
    >
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[480px] overflow-hidden rounded-2xl border shadow-2xl"
          style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
        >
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page or action… (Esc to close)"
            className="w-full border-b bg-transparent px-4 py-3 text-sm outline-none"
            style={{ borderColor: 'var(--line)', color: 'var(--ink)' }}
          />
          <ul className="m-0 max-h-72 list-none overflow-y-auto p-1.5">
            {filtered.map((it) => (
              <li key={it.id}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    it.run();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium hover:opacity-85"
                  style={{ color: 'var(--ink)' }}
                >
                  <span>{it.label}</span>
                  <span
                    className="rounded px-1.5 py-0.5 font-mono text-[10px]"
                    style={{ background: 'var(--bg)', color: 'var(--mute)' }}
                  >
                    {it.hint}
                  </span>
                </button>
              </li>
            ))}
            {filtered.length === 0 && (
              <li className="px-3 py-4 text-center text-xs" style={{ color: 'var(--mute)' }}>
                No matching commands.
              </li>
            )}
          </ul>
        </div>
      )}

      {helpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[380px] rounded-2xl border p-5 shadow-2xl"
          style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        >
          <h3 className="fm-heading">KEYBOARD SHORTCUTS</h3>
          <ul className="m-0 list-none space-y-2 p-0 text-xs">
            {[
              ['Ctrl + K', 'Command palette'],
              ['g then l', 'Live page'],
              ['g then p', 'Plan & Map'],
              ['g then b', 'Book alternative'],
              ['g then a', 'Alerts'],
              ['?', 'Toggle this help'],
            ].map(([k, d]) => (
              <li key={k} className="flex items-center justify-between">
                <span>{d}</span>
                <kbd
                  className="rounded border px-2 py-0.5 font-mono text-[11px]"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  {k}
                </kbd>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setHelpOpen(false)} className="fm-btn go mt-4 w-full">
            Close
          </button>
        </div>
      )}
    </div>
  );
}
