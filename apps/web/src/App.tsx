import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './app/AppShell.js';
import { LoginPage, SignupPage } from './features/auth/AuthPages.js';
import { useMe } from './features/auth/queries.js';
import { ProfilePage } from './features/profile/ProfilePage.js';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const { data: user, isLoading, isError } = useMe();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--text-muted)] text-sm">
        Loading session...
      </div>
    );
  }

  if (isError || !user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  return <>{children}</>;
}

function DashboardPlaceholder() {
  const { data: user } = useMe();
  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-4">
      <h1 className="text-xl font-semibold tracking-tight">
        Welcome back, {user?.displayName}
      </h1>
      <p className="text-sm text-[var(--text-muted)]">
        Your groups and upcoming hackathons will appear here.
      </p>
    </div>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/" element={<DashboardPlaceholder />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/g/:groupId" element={<DashboardPlaceholder />} />
      </Route>
    </Routes>
  );
}
