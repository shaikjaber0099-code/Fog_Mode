import { useNavigate } from 'react-router-dom';
import { CoachPanel } from '../components/TrainTransition';
import { ExtraNetworkAlertsCard } from '../components/NonHeroCatalogCards';
import { BackupOptions } from '../features/backup-seat-finder';
import { getActiveBackupDefaults } from '../features/custom-journey';
import { useFogMode } from '../context/FogModeContext';
import { AlertsScreen } from '../screens/AlertsScreen';

export function AlertsPage({ mobile }: { mobile: boolean }) {
  const navigate = useNavigate();
  const { journey, snap, markAlertRead } = useFogMode();

  return (
    <div className="fm-page-container fm-page-alerts">
      <CoachPanel index={0} mobile={mobile}>
        <AlertsScreen
          alerts={snap.alerts}
          deliveries={snap.deliveries}
          suppressedCount={snap.suppressedCount}
          onMarkRead={markAlertRead}
          onOpenAlternatives={() => navigate('/book')}
        />
        <ExtraNetworkAlertsCard />
        <BackupOptions
          key={journey.id}
          defaultPreferredClass={getActiveBackupDefaults(journey.id).preferredClass}
        />
      </CoachPanel>
    </div>
  );
}
