export function TicketSkeleton() {
  return (
    <div className="mx-auto max-w-[680px] space-y-3" aria-label="Loading page">
      <div className="fm-card tk animate-pulse" style={{ height: 150, opacity: 0.7 }}>
        <div className="h-4 w-36 rounded" style={{ background: 'var(--line)' }} />
        <div className="mt-4 h-10 w-52 rounded" style={{ background: 'var(--line)' }} />
        <div className="mt-4 h-3 w-full rounded" style={{ background: 'var(--line)' }} />
      </div>
      <div className="fm-card animate-pulse" style={{ height: 190, opacity: 0.55 }}>
        <div className="h-5 w-44 rounded" style={{ background: 'var(--line)' }} />
        <div className="mt-4 h-3 w-11/12 rounded" style={{ background: 'var(--line)' }} />
        <div className="mt-2 h-3 w-4/5 rounded" style={{ background: 'var(--line)' }} />
        <div className="mt-6 h-3 w-full rounded-full" style={{ background: 'var(--line)' }} />
      </div>
    </div>
  );
}
