import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';

const ForgotPasswordPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage })));
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const LeadsPage = lazy(() => import('@/pages/LeadsPage').then((m) => ({ default: m.LeadsPage })));
const ClientsPage = lazy(() => import('@/pages/ClientsPage').then((m) => ({ default: m.ClientsPage })));
const DealsPage = lazy(() => import('@/pages/DealsPage').then((m) => ({ default: m.DealsPage })));
const QuotationsPage = lazy(() => import('@/pages/QuotationsPage').then((m) => ({ default: m.QuotationsPage })));
const ProjectsPage = lazy(() => import('@/pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })));
const TasksPage = lazy(() => import('@/pages/TasksPage').then((m) => ({ default: m.TasksPage })));
const EmployeesPage = lazy(() => import('@/pages/HRPages').then((m) => ({ default: m.EmployeesPage })));
const AttendancePage = lazy(() => import('@/pages/HRPages').then((m) => ({ default: m.AttendancePage })));
const LeavesPage = lazy(() => import('@/pages/HRPages').then((m) => ({ default: m.LeavesPage })));
const PayrollPage = lazy(() => import('@/pages/HRPages').then((m) => ({ default: m.PayrollPage })));
const FinancePage = lazy(() => import('@/pages/FinanceAndInvoicePages').then((m) => ({ default: m.FinancePage })));
const ExpensesPage = lazy(() => import('@/pages/FinanceAndInvoicePages').then((m) => ({ default: m.ExpensesPage })));
const InvoicesPage = lazy(() => import('@/pages/FinanceAndInvoicePages').then((m) => ({ default: m.InvoicesPage })));
const TicketsPage = lazy(() => import('@/pages/OperationsAndAdminPages').then((m) => ({ default: m.TicketsPage })));
const MarketingPage = lazy(() => import('@/pages/OperationsAndAdminPages').then((m) => ({ default: m.MarketingPage })));
const DocumentsPage = lazy(() => import('@/pages/OperationsAndAdminPages').then((m) => ({ default: m.DocumentsPage })));
const ReportsPage = lazy(() => import('@/pages/OperationsAndAdminPages').then((m) => ({ default: m.ReportsPage })));
const NotificationsPage = lazy(() => import('@/pages/OperationsAndAdminPages').then((m) => ({ default: m.NotificationsPage })));
const SettingsPage = lazy(() => import('@/pages/OperationsAndAdminPages').then((m) => ({ default: m.SettingsPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const PageFallback = () => (
  <div className="min-h-[40vh] flex items-center justify-center text-sm text-muted-foreground">
    Loading...
  </div>
);

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-sm text-muted-foreground">
        Loading HillsBuzz CRM...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const RootEntry: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) {
    return <HomePage />;
  }
  if (!user) {
    return <HomePage />;
  }
  return <AppLayout />;
};

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/" element={<RootEntry />}>
              <Route index element={<DashboardPage />} />
            </Route>
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="leads" element={<LeadsPage />} />
              <Route path="clients" element={<ClientsPage />} />
              <Route path="deals" element={<DealsPage />} />
              <Route path="quotations" element={<QuotationsPage />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="tasks" element={<TasksPage />} />
              <Route path="employees" element={<EmployeesPage />} />
              <Route path="attendance" element={<AttendancePage />} />
              <Route path="leaves" element={<LeavesPage />} />
              <Route path="payroll" element={<PayrollPage />} />
              <Route path="finance" element={<FinancePage />} />
              <Route path="expenses" element={<ExpensesPage />} />
              <Route path="invoices" element={<InvoicesPage />} />
              <Route path="tickets" element={<TicketsPage />} />
              <Route path="marketing" element={<MarketingPage />} />
              <Route path="documents" element={<DocumentsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
