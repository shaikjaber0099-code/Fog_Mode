import {
  useEffect,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { CloseIcon } from './Icons';

export type DbThemeVariant = 'light' | 'dark';

function themeAttr(variant?: DbThemeVariant) {
  return variant ? { 'data-db-theme': variant } : {};
}

/* ---------------- Button ---------------- */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  theme?: DbThemeVariant;
}

export function Button({
  variant = 'secondary',
  theme,
  className = '',
  disabled,
  children,
  ...rest
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-[4px] border px-3 py-2 text-[14px] font-medium transition-opacity duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--db-accent)] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer';
  const styles: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[var(--db-accent)] border-[var(--db-accent)] text-white hover:opacity-90 active:opacity-80',
    secondary:
      'bg-[var(--db-card)] border-[var(--db-rule)] text-[var(--db-ink)] hover:opacity-85 active:opacity-75',
    ghost: 'bg-transparent border-transparent text-[var(--db-ink)] hover:border-[var(--db-rule)]',
    danger: 'bg-[var(--db-red)] border-[var(--db-red)] text-white hover:opacity-90 active:opacity-80',
  };

  return (
    <button
      {...themeAttr(theme)}
      disabled={disabled}
      className={`${base} ${styles[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ---------------- Tag ---------------- */
export type TagTone = 'neutral' | 'safe' | 'risk' | 'critical' | 'accent';

export function Tag({
  tone = 'neutral',
  leftBar = false,
  theme,
  className = '',
  children,
}: {
  tone?: TagTone;
  leftBar?: boolean;
  theme?: DbThemeVariant;
  className?: string;
  children: ReactNode;
}) {
  const toneColor: Record<TagTone, string> = {
    neutral: 'var(--db-muted)',
    safe: 'var(--db-green)',
    risk: 'var(--db-amber)',
    critical: 'var(--db-red)',
    accent: 'var(--db-accent)',
  };

  return (
    <span
      {...themeAttr(theme)}
      className={`db-mono inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5 text-[12px] font-semibold uppercase tracking-wider ${className}`}
      style={{
        borderColor: 'var(--db-rule)',
        color: tone === 'neutral' ? 'var(--db-ink)' : toneColor[tone],
        background: 'var(--db-card)',
        borderLeftWidth: leftBar ? '3px' : '1px',
        borderLeftColor: leftBar ? toneColor[tone] : 'var(--db-rule)',
      }}
    >
      {children}
    </span>
  );
}

/* ---------------- Card ---------------- */
export function Card({
  theme,
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { theme?: DbThemeVariant }) {
  return (
    <div
      {...themeAttr(theme)}
      className={`rounded-[4px] border p-4 ${className}`}
      style={{
        background: 'var(--db-card)',
        borderColor: 'var(--db-rule)',
        color: 'var(--db-ink)',
      }}
      {...rest}
    >
      {children}
    </div>
  );
}

/* ---------------- TicketCard ---------------- */
export function TicketCard({
  stubLabel,
  stubCode,
  theme,
  className = '',
  children,
  footer,
}: {
  stubLabel?: string;
  stubCode: string;
  theme?: DbThemeVariant;
  className?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <article {...themeAttr(theme)} className={`db-ticket overflow-hidden ${className}`}>
      <div className="flex flex-col sm:flex-row">
        <div
          className="flex items-center justify-between gap-2 border-b px-4 py-3 sm:w-28 sm:shrink-0 sm:flex-col sm:justify-center sm:border-b-0 sm:border-r"
          style={{ borderColor: 'var(--db-rule)' }}
        >
          {stubLabel && (
            <span className="db-display text-[12px]" style={{ color: 'var(--db-muted)' }}>
              {stubLabel}
            </span>
          )}
          <span className="db-mono text-[20px] font-bold" style={{ color: 'var(--db-ink)' }}>
            {stubCode}
          </span>
        </div>
        <div className="min-w-0 flex-1 p-4">{children}</div>
      </div>
      {footer && <div className="db-ticket-divider px-4 py-3">{footer}</div>}
    </article>
  );
}

/* ---------------- Table ---------------- */
export function Table({
  headers,
  rows,
  theme,
  flashRowIndex,
}: {
  headers: string[];
  rows: Array<Array<ReactNode>>;
  theme?: DbThemeVariant;
  flashRowIndex?: number | null;
}) {
  return (
    <div {...themeAttr(theme)} className="overflow-x-auto rounded-[4px] border" style={{ borderColor: 'var(--db-rule)' }}>
      <table className="db-table">
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, rIdx) => (
            <tr key={rIdx} className={flashRowIndex === rIdx ? 'db-row-flash' : ''}>
              {cells.map((cell, cIdx) => (
                <td key={cIdx}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- Input ---------------- */
export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  theme?: DbThemeVariant;
}

export function Input({ label, error, theme, className = '', id, ...rest }: InputProps) {
  return (
    <div {...themeAttr(theme)} className="flex flex-col gap-1">
      {label && (
        <label htmlFor={id} className="db-mono text-[12px] font-medium uppercase" style={{ color: 'var(--db-muted)' }}>
          {label}
        </label>
      )}
      <input
        id={id}
        className={`rounded-[4px] border px-3 py-2 text-[14px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--db-accent)] disabled:opacity-50 ${className}`}
        style={{
          background: 'var(--db-card)',
          borderColor: error ? 'var(--db-red)' : 'var(--db-rule)',
          color: 'var(--db-ink)',
        }}
        {...rest}
      />
      {error && (
        <span className="text-[12px]" style={{ color: 'var(--db-red)' }}>
          {error}
        </span>
      )}
    </div>
  );
}

/* ---------------- Select ---------------- */
export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  theme?: DbThemeVariant;
}

export function Select({ label, theme, className = '', id, children, ...rest }: SelectProps) {
  return (
    <div {...themeAttr(theme)} className="flex flex-col gap-1">
      {label && (
        <label htmlFor={id} className="db-mono text-[12px] font-medium uppercase" style={{ color: 'var(--db-muted)' }}>
          {label}
        </label>
      )}
      <select
        id={id}
        className={`rounded-[4px] border px-3 py-2 text-[14px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--db-accent)] disabled:opacity-50 ${className}`}
        style={{
          background: 'var(--db-card)',
          borderColor: 'var(--db-rule)',
          color: 'var(--db-ink)',
        }}
        {...rest}
      >
        {children}
      </select>
    </div>
  );
}

/* ---------------- Tabs ---------------- */
export function Tabs({
  items,
  activeId,
  onChange,
  theme,
}: {
  items: Array<{ id: string; label: string }>;
  activeId: string;
  onChange: (id: string) => void;
  theme?: DbThemeVariant;
}) {
  return (
    <div
      {...themeAttr(theme)}
      role="tablist"
      className="flex gap-4 border-b"
      style={{ borderColor: 'var(--db-rule)' }}
    >
      {items.map((it) => {
        const active = it.id === activeId;
        return (
          <button
            key={it.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(it.id)}
            className="db-display relative cursor-pointer pb-2 text-[14px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--db-accent)]"
            style={{
              color: active ? 'var(--db-ink)' : 'var(--db-muted)',
              borderBottom: active ? '2px solid var(--db-accent)' : '2px solid transparent',
            }}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Drawer ---------------- */
export function Drawer({
  open,
  onClose,
  title,
  theme,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  theme?: DbThemeVariant;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div {...themeAttr(theme)} className="fixed inset-0 z-50 flex justify-end bg-black/50" role="dialog" aria-modal="true">
      <div
        className="flex h-full w-full max-w-md flex-col border-l p-4 transition-transform duration-200 ease-out"
        style={{
          background: 'var(--db-card)',
          borderColor: 'var(--db-rule)',
          color: 'var(--db-ink)',
        }}
      >
        <div className="mb-3 flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--db-rule)' }}>
          <h3 className="db-display text-[20px] font-bold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="cursor-pointer rounded-[2px] border p-1 focus-visible:outline-2 focus-visible:outline-[var(--db-accent)]"
            style={{ borderColor: 'var(--db-rule)', color: 'var(--db-ink)' }}
          >
            <CloseIcon size={16} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/* ---------------- Toast ---------------- */
export function Toast({
  message,
  tone = 'neutral',
  theme,
}: {
  message: string | null;
  tone?: TagTone;
  theme?: DbThemeVariant;
}) {
  if (!message) return null;
  return (
    <div
      {...themeAttr(theme)}
      role="status"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-[4px] border px-3 py-2 text-[14px]"
      style={{
        background: 'var(--db-card)',
        borderColor: 'var(--db-rule)',
        color: 'var(--db-ink)',
        boxShadow: 'var(--db-ticket-shadow)',
      }}
    >
      <Tag tone={tone} leftBar>
        {tone === 'neutral' ? 'INFO' : tone.toUpperCase()}
      </Tag>
      <span>{message}</span>
    </div>
  );
}

/* ---------------- Skeleton ---------------- */
export function Skeleton({
  className = 'h-4 w-full',
  theme,
}: {
  className?: string;
  theme?: DbThemeVariant;
}) {
  return (
    <div
      {...themeAttr(theme)}
      aria-hidden="true"
      className={`rounded-[2px] opacity-40 ${className}`}
      style={{ background: 'var(--db-rule)' }}
    />
  );
}

/* ---------------- EmptyState ---------------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
  theme,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  theme?: DbThemeVariant;
}) {
  return (
    <Card theme={theme} className="flex flex-col items-start gap-2 p-6">
      {icon && <div style={{ color: 'var(--db-muted)' }}>{icon}</div>}
      <h3 className="db-display text-[20px] font-bold" style={{ color: 'var(--db-ink)' }}>
        {title}
      </h3>
      <p className="db-sans text-[14px]" style={{ color: 'var(--db-muted)' }}>
        {description}
      </p>
      {action && <div className="mt-2">{action}</div>}
    </Card>
  );
}
