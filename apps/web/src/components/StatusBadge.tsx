import { AlertTriangle, CheckCircle2, CloudOff, OctagonAlert } from 'lucide-react';
import type { RiskStatus } from '@fog-mode/shared';

interface StatusBadgeProps {
  status: RiskStatus;
  size?: 'sm' | 'md' | 'lg';
  pulse?: boolean;
}

export const STATUS_META: Record<
  RiskStatus,
  {
    label: string;
    short: string;
    color: string;
    Icon: typeof CheckCircle2;
  }
> = {
  SAFE: { label: 'SAFE', short: 'Safe', color: '#1F9D63', Icon: CheckCircle2 },
  AT_RISK: { label: 'AT RISK', short: 'At risk', color: '#E8A317', Icon: AlertTriangle },
  CRITICAL: { label: 'CRITICAL', short: 'Critical', color: '#D64045', Icon: OctagonAlert },
  INSUFFICIENT_DATA: {
    label: 'INSUFFICIENT DATA',
    short: 'No signal',
    color: '#7A8499',
    Icon: CloudOff,
  },
};

export function StatusBadge({ status, size = 'md', pulse = false }: StatusBadgeProps) {
  const meta = STATUS_META[status];
  const Icon = meta.Icon;
  const pad =
    size === 'sm' ? 'px-2.5 py-1 text-[12px]' : size === 'lg' ? 'px-3.5 py-1.5 text-[15px]' : '';

  return (
    <span
      key={status}
      className={`fm-badge ${pulse || status === 'CRITICAL' ? 'pulse' : ''} ${pad}`}
      role="status"
      aria-live="polite"
      style={
        size === 'sm'
          ? { background: meta.color, color: status === 'AT_RISK' ? '#1b1400' : '#fff' }
          : undefined
      }
    >
      <span
        className="h-3 w-3 rounded-full opacity-90"
        style={{ background: 'currentColor' }}
        aria-hidden="true"
      />
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
