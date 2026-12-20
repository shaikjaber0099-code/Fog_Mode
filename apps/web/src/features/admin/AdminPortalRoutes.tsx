import { Route, Routes } from 'react-router-dom';
import { AdminActiveJourneysPage } from './AdminActiveJourneysPage';
import { AdminAlertsPage } from './AdminAlertsPage';
import { AdminConnectionRisksPage } from './AdminConnectionRisksPage';
import { AdminProvider } from './AdminContext';
import {
  AdminAlternativesPage,
  AdminHeatmapPage,
  AdminSimulationCentrePage,
  AdminStationsPage,
} from './AdminIntelligencePages';
import { AdminLayout } from './AdminLayout';
import { AdminOverviewPage } from './AdminOverviewPage';
import {
  AdminAnalyticsPage,
  AdminAuditLogsPage,
  AdminProviderHealthPage,
  AdminSettingsPage,
} from './AdminSystemPages';
import { AdminTrainMonitoringPage } from './AdminTrainMonitoringPage';

export function AdminPortalRoutes() {
  return (
    <AdminProvider>
      <AdminLayout>
        <Routes>
          <Route path="/admin" element={<AdminOverviewPage />} />
          <Route path="/admin/journeys" element={<AdminActiveJourneysPage />} />
          <Route path="/admin/trains" element={<AdminTrainMonitoringPage />} />
          <Route path="/admin/risks" element={<AdminConnectionRisksPage />} />
          <Route path="/admin/alerts" element={<AdminAlertsPage />} />
          <Route path="/admin/alternatives" element={<AdminAlternativesPage />} />
          <Route path="/admin/sim" element={<AdminSimulationCentrePage />} />
          <Route path="/admin/heatmap" element={<AdminHeatmapPage />} />
          <Route path="/admin/stations" element={<AdminStationsPage />} />
          <Route path="/admin/health" element={<AdminProviderHealthPage />} />
          <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
          <Route path="/admin/audit" element={<AdminAuditLogsPage />} />
          <Route path="/admin/settings" element={<AdminSettingsPage />} />
          <Route path="*" element={<AdminOverviewPage />} />
        </Routes>
      </AdminLayout>
    </AdminProvider>
  );
}
