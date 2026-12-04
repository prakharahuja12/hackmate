import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './app/AppShell.js';
import { ActivityPage } from './features/activity/ActivityPage.js';
import { LoginPage, SignupPage } from './features/auth/AuthPages.js';
import { useMe } from './features/auth/queries.js';
import { CalendarPage } from './features/calendar/CalendarPage.js';
import { DashboardPage } from './features/dashboard/DashboardPage.js';
import { GroupLayout } from './features/groups/GroupLayout.js';
import { GroupSettingsPage } from './features/groups/GroupSettingsPage.js';
import { JoinInvitePage } from './features/groups/JoinInvitePage.js';
import { NotesPage } from './features/notes/NotesPage.js';
import { ProfilePage } from './features/profile/ProfilePage.js';
import { SocketProvider } from './features/sync/SocketProvider.js';
import { TasksPage } from './features/tasks/TasksPage.js';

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

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/join/:code" element={<JoinInvitePage />} />
      <Route
        element={
          <RequireAuth>
            <SocketProvider>
              <AppShell />
            </SocketProvider>
          </RequireAuth>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/g/:groupId" element={<GroupLayout />}>
          <Route index element={<CalendarPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="notes" element={<NotesPage />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="settings" element={<GroupSettingsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
