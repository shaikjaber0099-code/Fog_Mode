const STATUS_BAR: Record<string, { bar: string; label: string }> = {
  SAFE: { bar: '#22c55e', label: 'SAFE' },
  CLEAR: { bar: '#22c55e', label: 'CLEAR' },
  HEALTHY: { bar: '#22c55e', label: 'HEALTHY' },
  AT_RISK: { bar: '#f59e0b', label: 'AT RISK' },
  ALTERNATIVE: { bar: '#f59e0b', label: 'ALTERNATIVE' },
  WARNING: { bar: '#f59e0b', label: 'WARNING' },
  CRITICAL: { bar: '#ef4444', label: 'CRITICAL' },
  INSUFFICIENT_DATA: { bar: '#9ca3af', label: 'NO SIGNAL' },
  INFO: { bar: '#9ca3af', label: 'INFO' },
};

export function OpsStatusTag({ status }: { status: string }) {
  const meta = STATUS_BAR[status] ?? { bar: '#9ca3af', label: status };
  return (
    <span
      className="inline-flex items-center rounded-[2px] border border-[#2e3338] bg-[#23272b] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#e5e7eb] tabular-nums"
      style={{ borderLeft: `3px solid ${meta.bar}` }}
    >
      {meta.label}
    </span>
  );
}
