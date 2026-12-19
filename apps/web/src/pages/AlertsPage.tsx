import { useNavigate } from 'react-router-dom';
import { CoachPanel } from '../components/TrainTransition';
import { useFogMode } from '../context/FogModeContext';
import { AlertsScreen } from '../screens/AlertsScreen';

export function AlertsPage({ mobile }: { mobile: boolean }) {
  const navigate = useNavigate();
  const { snap, markAlertRead } = useFogMode();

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
      </CoachPanel>
    </div>
  );
}
