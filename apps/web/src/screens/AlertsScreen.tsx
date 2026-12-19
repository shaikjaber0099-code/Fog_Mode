import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  formatIstTime,
  type AlertRecord,
  type DeliveryRecord,
} from '@fog-mode/shared';
import { useFogMode } from '../context/FogModeContext';

interface AlertsScreenProps {
  alerts: AlertRecord[];
  deliveries: DeliveryRecord[];
  suppressedCount: number;
  onMarkRead: (alertId: string) => void;
  onOpenAlternatives: () => void;
}

const COLOR_BY_URGENCY = {
  urgent: 'var(--crit)',
  warning: 'var(--risk)',
  info: 'var(--info)',
};

export function AlertsScreen({
  alerts,
  deliveries,
  suppressedCount,
  onMarkRead,
  onOpenAlternatives,
}: AlertsScreenProps) {
  const reduced = useReducedMotion();
  const { settings, snoozeAlerts, clearSnooze } = useFogMode();
  const [filter, setFilter] = useState<'all' | 'urgent' | 'warning' | 'info'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const snoozed = Boolean(settings.alertsSnoozedUntil && Date.now() < settings.alertsSnoozedUntil);
  const filtered = alerts.filter((a) => (filter === 'all' ? true : a.urgency === filter));

  return (
    <section className="fm-card">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="fm-heading mb-0">ALERTS</h3>
        <span
          className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
          style={{ background: 'var(--bg)', color: 'var(--mute)' }}
        >
          {suppressedCount} held back
        </span>
      </div>

      {/* Filters + Snooze controls */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: 'var(--line)' }}>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All'],
              ['urgent', 'Critical'],
              ['warning', 'At risk'],
              ['info', 'Info'],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`fm-btn px-2.5 py-1 text-[11px] ${filter === id ? 'on' : ''}`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {snoozed ? (
            <button type="button" onClick={clearSnooze} className="fm-btn on px-2.5 py-1 text-[11px]">
              Unmute alerts
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => snoozeAlerts(30)}
                className="fm-btn px-2.5 py-1 text-[11px]"
              >
                Snooze 30m
              </button>
              <button
                type="button"
                onClick={() => snoozeAlerts(60)}
                className="fm-btn px-2.5 py-1 text-[11px]"
              >
                Snooze 1h
              </button>
            </>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-4 text-[12px]" style={{ color: 'var(--mute)' }}>
          {alerts.length === 0
            ? 'Quiet so far. Fog Mode only speaks when something changes your connection.'
            : 'No alerts match the selected filter.'}
        </p>
      ) : (
        <ul className="m-0 list-none p-0">
          {filtered.map((alert, idx) => {
            const isCritical = alert.urgency === 'urgent';
            const c =
              alert.trigger === 'recovery_safe'
                ? 'var(--safe)'
                : alert.trigger === 'insufficient_data'
                  ? 'var(--idk)'
                  : COLOR_BY_URGENCY[alert.urgency];
            const ds = deliveries.filter((d) => d.alertId === alert.id);
            const emailDel = ds.find((d) => d.channel === 'email');
            const expanded = expandedId === alert.id;

            return (
              <motion.li
                key={alert.id}
                className={`fm-alert-item ${isCritical && !reduced ? 'fm-alert-shake-once' : ''}`}
                style={{ ['--c' as string]: c }}
                initial={reduced ? { opacity: 0 } : { opacity: 0, x: 38 }}
                animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
                transition={
                  reduced
                    ? { duration: 0.15 }
                    : {
                        type: 'spring',
                        stiffness: 340,
                        damping: 20,
                        mass: 0.85,
                        delay: Math.min(idx * 0.05, 0.3),
                      }
                }
                onClick={() => !alert.read && onMarkRead(alert.id)}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <b className="block text-[14px]" style={{ color: 'var(--ink)' }}>
                    {alert.title}
                  </b>
                  {isCritical && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenAlternatives();
                      }}
                      className="rounded-lg bg-[#D64045] px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      Rebook now
                    </button>
                  )}
                </div>

                <p className="my-1 text-[13px] leading-snug" style={{ color: 'var(--ink)' }}>
                  {alert.message}
                </p>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedId(expanded ? null : alert.id);
                  }}
                  className="mt-1 text-[11px] font-semibold underline-offset-2 hover:underline"
                  style={{ color: 'var(--info)' }}
                >
                  {expanded ? 'Hide decision logic' : 'Why was I alerted?'}
                </button>

                {expanded && (
                  <div
                    className="mt-1.5 rounded-lg border p-2 font-mono text-[11px]"
                    style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--mute)' }}
                  >
                    <div>Trigger: {alert.trigger}</div>
                    <div>Rule reason: {alert.reason}</div>
                    <div>Dedup fingerprint: {alert.fingerprint}</div>
                  </div>
                )}

                <small className="mt-1 block font-mono text-[11px]" style={{ color: 'var(--mute)' }}>
                  {formatIstTime(alert.timestampUtc)} ·{' '}
                  {alert.inAppOnly
                    ? 'In-app notice only'
                    : emailDel
                      ? `Email via SNS · ${emailDel.status} (simulated)`
                      : 'In-app delivered'}
                </small>
              </motion.li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
