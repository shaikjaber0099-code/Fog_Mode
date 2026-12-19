import { useFogMode } from '../context/FogModeContext';
import { NonHeroStationOverlay } from './NonHeroStationOverlay';

interface StationBackgroundProps {
  src?: string;
}

// Real-photo station background. Put your photo at apps/web/public/station.jpg
// Mounted once in the app shell (outside <Routes>).
export function StationBackground({ src = '/station.jpg' }: StationBackgroundProps) {
  const { settings } = useFogMode();

  if (settings.sceneLevel === 'off') return null;

  const overlayOpacity = settings.sceneLevel === 'full' ? 0.58 : 0.75;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      <div
        className="station-photo"
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `url(${src})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center bottom',
          backgroundRepeat: 'no-repeat',
        }}
      />
      {/* readability overlay: page bg colour at ~75% (default Subtle) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'var(--bg, var(--background, #f6efd6))',
          opacity: overlayOpacity,
          transition: 'opacity 300ms ease, background 600ms ease',
        }}
      />
      <NonHeroStationOverlay />
      <style>{`
        [data-theme="dark"] .station-photo,
        [data-theme="signal"] .station-photo,
        .dark .station-photo {
          filter: brightness(.55) saturate(.9);
        }
        @media (max-width: 700px) {
          .station-photo {
            background-position: 30% bottom;
          }
        }
      `}</style>
    </div>
  );
}

export default StationBackground;
