import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppStateProvider, useAppState } from './lib/context/AppStateContext';
import { AppLayout } from './layouts/AppLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { LoginPage } from './features/auth/LoginPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { TripsListPage } from './features/transport/TripsListPage';
import { NewTripWizardPage } from './features/transport/NewTripWizardPage';
import { TripDetailPage } from './features/transport/TripDetailPage';
import { SchedulePage } from './features/transport/SchedulePage';
import { DriversPage } from './features/transport/DriversPage';
import { VehiclesPage } from './features/transport/VehiclesPage';
import { DriverMobilePage } from './features/transport/DriverMobilePage';
import { ItemsListPage } from './features/inventory/ItemsListPage';
import { ItemDetailPage } from './features/inventory/ItemDetailPage';
import { MetersPage } from './features/inventory/MetersPage';
import { MyLeavePage } from './features/leave/MyLeavePage';
import { ApplyLeavePage } from './features/leave/ApplyLeavePage';
import { LeaveCalendarPage } from './features/leave/LeaveCalendarPage';
import { LeaveApprovalsPage } from './features/leave/LeaveApprovalsPage';
import { RequestsListPage } from './features/requests/RequestsListPage';
import { NewRequestPage } from './features/requests/NewRequestPage';
import { RequestDetailPage } from './features/requests/RequestDetailPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { UsersPage } from './features/admin/UsersPage';
import { SettingsPage } from './features/admin/SettingsPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAppState();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-5xl font-bold text-primary">404</p>
      <h2 className="mt-2 text-lg font-semibold text-ink">Page not found</h2>
      <p className="mt-1 text-sm text-muted">
        The page you requested does not exist in this prototype.
      </p>
    </div>
  );
}

export function App() {
  return (
    <AppStateProvider>
      <BrowserRouter>
        <Toaster position="top-right" richColors />
        <Routes>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>

          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<DashboardPage />} />

            {/* Transport */}
            <Route path="/transport/trips" element={<TripsListPage />} />
            <Route path="/transport/trips/new" element={<NewTripWizardPage />} />
            <Route path="/transport/trips/:id" element={<TripDetailPage />} />
            <Route path="/transport/schedule" element={<SchedulePage />} />
            <Route path="/transport/drivers" element={<DriversPage />} />
            <Route path="/transport/vehicles" element={<VehiclesPage />} />
            <Route path="/transport/my-assignments" element={<DriverMobilePage />} />

            {/* Inventory & Utilities */}
            <Route path="/inventory/items" element={<ItemsListPage />} />
            <Route path="/inventory/items/:id" element={<ItemDetailPage />} />
            <Route path="/inventory/meters" element={<MetersPage />} />

            {/* Leave & Requests */}
            <Route path="/leave/my-leave" element={<MyLeavePage />} />
            <Route path="/leave/apply" element={<ApplyLeavePage />} />
            <Route path="/leave/calendar" element={<LeaveCalendarPage />} />
            <Route path="/leave/approvals" element={<LeaveApprovalsPage />} />
            <Route path="/requests" element={<RequestsListPage />} />
            <Route path="/requests/new" element={<NewRequestPage />} />
            <Route path="/requests/:id" element={<RequestDetailPage />} />

            {/* Notifications, Reports & Admin */}
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/admin/users" element={<UsersPage />} />
            <Route path="/admin/settings" element={<SettingsPage />} />

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppStateProvider>
  );
}

export default App;
