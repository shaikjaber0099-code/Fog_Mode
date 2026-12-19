import { motion } from 'framer-motion';
import type { RankedClassOption } from './types';

function chipPalette(opt: RankedClassOption): { bg: string; color: string; border: string; label: string } {
  const { status, seats, wlPos, confirmChance } = opt.info;
  if (status === 'AVAILABLE') {
    return {
      bg: '#166534',
      color: '#F0FDF4',
      border: opt.isStarred ? '#FACC15' : '#22C55E',
      label: `${seats} seats`,
    };
  }
  if (status === 'RAC') {
    return {
      bg: '#92400E',
      color: '#FFFBEB',
      border: '#F59E0B',
      label: `RAC ${seats}`,
    };
  }
  if (status === 'WL' && (confirmChance === 'high' || confirmChance === 'medium')) {
    return {
      bg: '#92400E',
      color: '#FFFBEB',
      border: '#F59E0B',
      label: `WL ${wlPos ?? '?'}`,
    };
  }
  if (status === 'WL') {
    return {
      bg: '#991B1B',
      color: '#FEF2F2',
      border: '#EF4444',
      label: `WL ${wlPos ?? '?'}`,
    };
  }
  return {
    bg: '#7F1D1D',
    color: '#FEE2E2',
    border: '#DC2626',
    label: 'REGRET',
  };
}

export function ClassChip({
  option,
  index,
  onSelect,
}: {
  option: RankedClassOption;
  index: number;
  onSelect: () => void;
}) {
  const pal = chipPalette(option);

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      initial={{ opacity: 0, rotateX: -75, y: -4 }}
      animate={{ opacity: 1, rotateX: 0, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index * 0.06, 0.45), ease: [0.22, 1, 0.36, 1] }}
      className="shrink-0 rounded-lg border px-2.5 py-1.5 text-left font-mono transition hover:brightness-110"
      style={{
        background: pal.bg,
        color: pal.color,
        borderColor: pal.border,
        minWidth: 78,
        transformOrigin: 'top center',
      }}
      aria-label={`${option.cls} ${option.info.status} ${pal.label}`}
    >
      <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
        <span>
          {option.isStarred ? '★ ' : ''}
          {option.cls}
        </span>
        {option.isPreferred && (
          <span className="rounded bg-black/25 px-1 text-[8px]">PREF</span>
        )}
      </div>
      <div className="mt-0.5 text-[10px] font-semibold opacity-95">{pal.label}</div>
      {!option.fitsPassengers && option.info.status === 'AVAILABLE' && (
        <div className="text-[8px] opacity-80">Partial</div>
      )}
    </motion.button>
  );
}
