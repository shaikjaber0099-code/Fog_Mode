export function LiveScreenSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-label="Loading journey status">
      <div className="ticket-card h-24 w-full bg-ink/5 p-4" />
      <div className="ticket-card h-64 w-full bg-ink/5 p-5" />
      <div className="ticket-card h-36 w-full bg-ink/5 p-4" />
    </div>
  );
}
