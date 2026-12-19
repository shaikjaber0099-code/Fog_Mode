import { AnimatePresence, motion } from 'framer-motion';
import { buildFallbackChain } from './ranker';
import type { RankedBackupTrain, SeatClassCode } from './types';

const IRCTC_URL = 'https://www.irctc.co.in/nget/train-search';

export function BackupSheet({
  train,
  nextTrain,
  selectedClass,
  onClose,
  onRecheck,
  checking,
}: {
  train: RankedBackupTrain | null;
  nextTrain: RankedBackupTrain | null;
  selectedClass: SeatClassCode | null;
  onClose: () => void;
  onRecheck: () => void;
  checking: boolean;
}) {
  return (
    <AnimatePresence>
      {train && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 p-3 sm:items-center"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={`Backup details for ${train.availability.trainNo}`}
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.24 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[520px] rounded-2xl border p-4 shadow-2xl"
            style={{
              background: 'var(--board-bg, #0e1b2c)',
              color: 'var(--board-ink, #f4ebd0)',
              borderColor: 'rgba(255,255,255,0.18)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider opacity-70">
                  {train.availability.source.toUpperCase()} · SUBJECT TO CHANGE
                  {train.availability.chartPrepared ? ' · CHART PREPARED' : ''}
                </div>
                <h3 className="mt-0.5 text-lg font-bold text-white" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
                  {train.availability.trainNo} · {train.availability.name}
                  {selectedClass ? ` (${selectedClass})` : ''}
                </h3>
                <div className="font-mono text-xs opacity-80">
                  dep {train.availability.dep} → arr {train.availability.arr} (+{train.availability.delayVsPlanMin}m vs plan)
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/25 px-2.5 py-1 text-xs font-semibold text-white"
              >
                Close
              </button>
            </div>

            {train.preferredClassFull && train.suggestedClass && (
              <div className="mt-2.5 rounded-lg border border-[#E8A317]/60 bg-[#E8A317]/15 px-2.5 py-1.5 text-xs text-[#FDE68A]">
                Preferred class full — nearest option suggested: <b>{train.suggestedClass}</b>
              </div>
            )}

            {/* Class breakdown */}
            <div className="mt-3 grid grid-cols-2 gap-1.5 font-mono text-[11px] sm:grid-cols-3">
              {train.rankedClasses.map((c) => (
                <div
                  key={c.cls}
                  className="rounded-lg border px-2 py-1.5"
                  style={{
                    borderColor: c.cls === selectedClass ? '#FACC15' : 'rgba(255,255,255,0.16)',
                    background: 'rgba(255,255,255,0.05)',
                  }}
                >
                  <div className="font-bold text-white">
                    {c.isStarred ? '★ ' : ''}
                    {c.cls}
                  </div>
                  <div className="text-[10px] opacity-85">
                    {c.info.status === 'AVAILABLE'
                      ? `AVAILABLE · ${c.info.seats}`
                      : c.info.status === 'RAC'
                        ? `RAC ${c.info.seats}`
                        : c.info.status === 'WL'
                          ? `WL ${c.info.wlPos ?? '?'} (${c.info.confirmChance})`
                          : 'REGRET'}
                  </div>
                </div>
              ))}
            </div>

            {/* Fallback chain step list */}
            <div className="mt-3 border-t border-white/15 pt-3">
              <div className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-wider opacity-70">
                Fallback chain
              </div>
              <ol className="m-0 list-none space-y-1.5 p-0 text-xs">
                {buildFallbackChain(train, nextTrain).map((s) => (
                  <li key={s.step} className="flex gap-2 rounded-lg bg-white/5 px-2.5 py-1.5">
                    <span className="font-mono font-bold text-[#FACC15]">{s.step}.</span>
                    <div>
                      <b className="text-white">{s.label}</b>
                      <div className="text-[11px] opacity-80">{s.detail}</div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-3.5 flex flex-wrap gap-2">
              <a
                href={IRCTC_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 rounded-xl bg-[#1F9D63] px-3.5 py-2.5 text-center text-xs font-bold text-white hover:opacity-95"
              >
                Check and book on IRCTC
              </a>
              <button
                type="button"
                disabled={checking}
                onClick={onRecheck}
                className="rounded-xl border border-white/25 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50"
              >
                {checking ? 'Checking…' : 'Re-check seats'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
