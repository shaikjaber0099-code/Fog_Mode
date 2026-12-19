import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCircle2, Info, OctagonAlert, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  title: string;
  body?: string;
  tone: 'info' | 'warning' | 'urgent' | 'success';
}

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-3 top-14 z-50 flex w-[min(360px,calc(100vw-24px))] flex-col gap-2"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const border =
            toast.tone === 'urgent'
              ? 'border-[#D64045]/50'
              : toast.tone === 'warning'
                ? 'border-[#E8A317]/50'
                : toast.tone === 'success'
                  ? 'border-[#1F9D63]/50'
                  : 'border-[#2F6FDE]/40';
          const Icon =
            toast.tone === 'urgent'
              ? OctagonAlert
              : toast.tone === 'warning'
                ? Bell
                : toast.tone === 'success'
                  ? CheckCircle2
                  : Info;
          const iconColor =
            toast.tone === 'urgent'
              ? 'text-[#D64045]'
              : toast.tone === 'warning'
                ? 'text-[#E8A317]'
                : toast.tone === 'success'
                  ? 'text-[#1F9D63]'
                  : 'text-[#2F6FDE]';

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border ${border} bg-surface p-3 shadow-lg backdrop-blur-md`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-ink">{toast.title}</p>
                {toast.body && <p className="mt-0.5 text-[11px] leading-snug text-steel">{toast.body}</p>}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                className="rounded p-0.5 text-steel hover:bg-ink/5 hover:text-ink"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
