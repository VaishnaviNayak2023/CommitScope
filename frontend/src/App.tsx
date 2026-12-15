import { Component, lazy, Suspense, type ErrorInfo, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/context/AuthContext';
import { LanguageProvider } from '@/i18n/LanguageContext';
import { useTheme } from '@/hooks/useTheme';
import { AppShell } from '@/components/layout/AppShell';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { Home } from '@/pages/Home';
import { FullPageSpinner } from '@/components/common/spinner';
import { ErrorState } from '@/components/common/error-state';

const Login = lazy(() => import('@/pages/Login').then((module) => ({ default: module.Login })));
const Register = lazy(() => import('@/pages/Register').then((module) => ({ default: module.Register })));
const Dashboard = lazy(() => import('@/pages/Dashboard').then((module) => ({ default: module.Dashboard })));
const DashboardHub = lazy(() =>
  import('@/pages/DashboardHub').then((module) => ({ default: module.DashboardHub })),
);
const Repositories = lazy(() =>
  import('@/pages/Repositories').then((module) => ({ default: module.Repositories })),
);
const Languages = lazy(() =>
  import('@/pages/Languages').then((module) => ({ default: module.Languages })),
);
const ActivityPage = lazy(() =>
  import('@/pages/Activity').then((module) => ({ default: module.ActivityPage })),
);
const Compare = lazy(() => import('@/pages/Compare').then((module) => ({ default: module.Compare })));
const SavedProfiles = lazy(() =>
  import('@/pages/SavedProfiles').then((module) => ({ default: module.SavedProfiles })),
);
const Settings = lazy(() =>
  import('@/pages/Settings').then((module) => ({ default: module.Settings })),
);
const NotFound = lazy(() => import('@/pages/NotFound').then((module) => ({ default: module.NotFound })));
const OrganizationHome = lazy(() =>
  import('@/pages/Organization').then((module) => ({ default: module.OrganizationHome })),
);
const OrganizationPage = lazy(() =>
  import('@/pages/Organization').then((module) => ({ default: module.OrganizationPage })),
);
const SnapshotPage = lazy(() =>
  import('@/pages/Snapshot').then((module) => ({ default: module.SnapshotPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status && status >= 400 && status < 500) return false;
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
    mutations: { retry: false },
  },
});

interface BoundaryProps {
  children: ReactNode;
}

interface BoundaryState {
  error: Error | null;
}

class ErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Surface the failure in the console without leaking it to third parties.
    console.error('Unhandled UI error', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="container py-16">
          <ErrorState
            title="The interface hit an unexpected error"
            message="Reload the page to recover. If the problem continues, check the browser console for details."
            onRetry={() => window.location.reload()}
            backHref="/"
          />
        </div>
      );
    }
    return this.props.children;
  }
}

function AppToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} position="top-right" richColors closeButton />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <LanguageProvider>
        <AuthProvider>
          <ErrorBoundary>
            <Suspense fallback={<FullPageSpinner label="Loading page…" />}>
              <Routes>
              <Route element={<AppShell />}>
                <Route index element={<Home />} />
                <Route path="dashboard" element={<DashboardHub />} />
                <Route path="compare" element={<Compare />} />
                <Route path="org" element={<OrganizationHome />} />
                <Route path="org/:org" element={<OrganizationPage />} />
                <Route path="snapshots/:snapshotId" element={<SnapshotPage />} />
                <Route path="u/:username" element={<Dashboard />} />
                <Route path="u/:username/repositories" element={<Repositories />} />
                <Route path="u/:username/languages" element={<Languages />} />
                <Route path="u/:username/activity" element={<ActivityPage />} />
                <Route element={<ProtectedRoute />}>
                  <Route path="saved" element={<SavedProfiles />} />
                  <Route path="settings" element={<Settings />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Route>
              <Route element={<AuthLayout />}>
                <Route path="login" element={<Login />} />
                <Route path="register" element={<Register />} />
              </Route>
              </Routes>
            </Suspense>
            <AppToaster />
          </ErrorBoundary>
        </AuthProvider>
        </LanguageProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
