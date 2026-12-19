import { useFogMode } from '../context/FogModeContext';

export function OfflineBanner() {
  const { isOnline } = useFogMode();
  if (isOnline) return null;

  return (
    <div
      role="alert"
      className="px-3 py-1.5 text-center text-xs font-semibold"
      style={{ background: '#E8A317', color: '#1b1400' }}
    >
      Offline mode — showing last cached Fog Mode shell & local trips.
    </div>
  );
}
