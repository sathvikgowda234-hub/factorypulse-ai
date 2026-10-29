import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SimulationProvider } from './context/SimulationContext';

// Layout
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';

// Pages
import { DashboardPage } from './pages/DashboardPage';
import { LiveProductionPage } from './pages/LiveProductionPage';
import { SensorMonitoringPage } from './pages/SensorMonitoringPage';
import { ReconciliationPage } from './pages/ReconciliationPage';
import { ErpImportPage } from './pages/ErpImportPage';
import { BomConsumptionPage } from './pages/BomConsumptionPage';
import { FaultDetectionPage } from './pages/FaultDetectionPage';
import { FaultInvestigationPage } from './pages/FaultInvestigationPage';
import { MachineHealthPage } from './pages/MachineHealthPage';
import { MaintenanceOrdersPage } from './pages/MaintenanceOrdersPage';
import { AlertsPage } from './pages/AlertsPage';
import { ProductionOrdersPage } from './pages/ProductionOrdersPage';
import { WorkerFaultReportPage } from './pages/WorkerFaultReportPage';
import { CameraCountingPage } from './pages/CameraCountingPage';
import { ReportsPage } from './pages/ReportsPage';
import { AuditTrailPage } from './pages/AuditTrailPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { LoginPage } from './pages/LoginPage';

const ProtectedLayout: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-900 text-white text-xs">
        Initializing FactoryPulse AI Environment...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 font-sans">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/live-production" element={<LiveProductionPage />} />
            <Route path="/sensors" element={<SensorMonitoringPage />} />
            <Route path="/reconciliation" element={<ReconciliationPage />} />
            <Route path="/erp-imports" element={<ErpImportPage />} />
            <Route path="/bom-consumption" element={<BomConsumptionPage />} />
            <Route path="/fault-detection" element={<FaultDetectionPage />} />
            <Route path="/investigations" element={<FaultInvestigationPage />} />
            <Route path="/machine-health" element={<MachineHealthPage />} />
            <Route path="/work-orders" element={<MaintenanceOrdersPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/orders" element={<ProductionOrdersPage />} />
            <Route path="/worker-reports" element={<WorkerFaultReportPage />} />
            <Route path="/camera-counting" element={<CameraCountingPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/audit-trail" element={<AuditTrailPage />} />
            <Route path="/admin-settings" element={<AdminSettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SimulationProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/*" element={<ProtectedLayout />} />
          </Routes>
        </SimulationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

