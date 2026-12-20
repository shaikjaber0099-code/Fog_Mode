import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { opsStore, type OpsSnapshot } from '../../services/opsStore';

interface AdminContextValue {
  snapshot: OpsSnapshot;
  loading: boolean;
  error: string | null;
  lastSyncedAt: string | null;
  refresh: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<OpsSnapshot>(() => opsStore.getLocalSnapshot());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await opsStore.getSnapshot();
      setSnapshot(next);
      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Ops Store');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const unsub = opsStore.subscribe(() => {
      setSnapshot(opsStore.getLocalSnapshot());
    });
    const timer = window.setInterval(refresh, 5000);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, [refresh]);

  const value = useMemo<AdminContextValue>(
    () => ({ snapshot, loading, error, lastSyncedAt, refresh }),
    [snapshot, loading, error, lastSyncedAt, refresh],
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdminOps() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdminOps must be used inside AdminProvider');
  return ctx;
}
