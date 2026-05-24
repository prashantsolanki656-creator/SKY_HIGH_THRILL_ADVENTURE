import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import IntersectObserver from '@/components/common/IntersectObserver';
import { Toaster } from '@/components/ui/sonner';

// Layout
import AppShell from '@/components/layout/AppShell';

// Public pages
import LoginPage from '@/pages/LoginPage';
import ZoneSelectorPage from '@/pages/ZoneSelectorPage';

// Protected pages
import DashboardPage from '@/pages/DashboardPage';
import DailyEntryPage from '@/pages/DailyEntryPage';
import MonthlySummaryPage from '@/pages/MonthlySummaryPage';
import CashBookPage from '@/pages/CashBookPage';
import HistoryPage from '@/pages/HistoryPage';
import AdvancePage from '@/pages/AdvancePage';
import NotificationCenterPage from '@/pages/NotificationCenterPage';
import ActivityLogPage from '@/pages/ActivityLogPage';
import InventoryPage from '@/pages/InventoryPage';
import ManageUsersPage from '@/pages/ManageUsersPage';

// 404
import NotFound from '@/pages/NotFound';

const App: React.FC = () => {
  return (
    <Router>
      <IntersectObserver />
      <Routes>
        {/* ── Public routes ─────────────────────────────── */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/zone-select" element={<ZoneSelectorPage />} />

        {/* ── Protected routes (inside AppShell) ────────── */}
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/entry" element={<DailyEntryPage />} />
          <Route path="/summary" element={<MonthlySummaryPage />} />
          <Route path="/cashbook" element={<CashBookPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/advance" element={<AdvancePage />} />
          <Route path="/notifications" element={<NotificationCenterPage />} />
          <Route path="/actlog" element={<ActivityLogPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/settings/users" element={<ManageUsersPage />} />
        </Route>

        {/* ── Default redirect ───────────────────────────── */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Toaster richColors position="top-right" />
    </Router>
  );
};

export default App;
