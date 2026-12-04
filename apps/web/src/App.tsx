import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './app/AppShell.js';
import { LoginPage, SignupPage } from './features/auth/AuthPages.js';
import { useMe } from './features/auth/queries.js';
import { CalendarPage } from './features/calendar/CalendarPage.js';
import { GroupLayout } from './features/groups/GroupLayout.js';
import { GroupSettingsPage } from './features/groups/GroupSettingsPage.js';
import { JoinInvitePage } from './features/groups/JoinInvitePage.js';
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
        Select a group from the sidebar or create a new one to start planning.
      </p>
    </div>
  );
}

function SectionPlaceholder({ title }: { title: string }) {
  return (
    <div className="p-6 text-sm text-[var(--text-muted)]">{title} coming in next milestone.</div>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/join/:code" element={<JoinInvitePage />} />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/" element={<DashboardPlaceholder />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/g/:groupId" element={<GroupLayout />}>
          <Route index element={<CalendarPage />} />
          <Route path="tasks" element={<SectionPlaceholder title="Tasks" />} />
          <Route path="notes" element={<SectionPlaceholder title="Notes" />} />
          <Route path="activity" element={<SectionPlaceholder title="Activity" />} />
          <Route path="settings" element={<GroupSettingsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
