import { Link, Outlet, useNavigate } from 'react-router-dom';
import { Calendar, LogOut, Moon, Sun, User } from 'lucide-react';
import { Button } from '../components/ui/Button.js';
import { applyThemePref } from '../lib/theme.js';
import { useLogout, useMe, useUpdateProfile } from '../features/auth/queries.js';

export function AppShell() {
  const { data: user } = useMe();
  const logout = useLogout();
  const updateProfile = useUpdateProfile();
  const navigate = useNavigate();

  const toggleTheme = () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    applyThemePref(next);
    if (user) {
      updateProfile.mutate({ themePref: next });
    }
  };

  const handleLogout = async () => {
    await logout.mutateAsync();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg)] text-[var(--text)]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col border-r border-[var(--border)] bg-[var(--surface)] p-4 justify-between shrink-0">
        <div className="space-y-6">
          <Link to="/" className="flex items-center gap-2 font-semibold text-base tracking-tight">
            <Calendar className="w-5 h-5 text-[var(--accent)]" />
            <span>HackMate</span>
          </Link>
          <nav className="space-y-1 text-sm">
            <Link
              to="/"
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] text-[var(--text)]"
            >
              <Calendar className="w-4 h-4 text-[var(--text-muted)]" />
              <span>All Groups</span>
            </Link>
            <Link
              to="/profile"
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[var(--surface-2)] text-[var(--text)]"
            >
              <User className="w-4 h-4 text-[var(--text-muted)]" />
              <span>Profile</span>
            </Link>
          </nav>
        </div>

        <div className="space-y-2 pt-4 border-t border-[var(--border)]">
          {user && (
            <div className="flex items-center gap-2.5 px-2 py-1.5">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                style={{ backgroundColor: user.avatarColor }}
              >
                {user.displayName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium truncate">{user.displayName}</p>
              </div>
            </div>
          )}
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex-1 justify-start"
            >
              <Sun className="w-4 h-4 hidden [data-theme='dark']_&:block" />
              <Moon className="w-4 h-4 block [data-theme='dark']_&:hidden" />
              <span>Theme</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden flex items-center justify-between px-4 h-14 border-b border-[var(--border)] bg-[var(--surface)] sticky top-0 z-20">
        <Link to="/" className="flex items-center gap-2 font-semibold text-base">
          <Calendar className="w-5 h-5 text-[var(--accent)]" />
          <span>HackMate</span>
        </Link>
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="sm" onClick={toggleTheme} aria-label="Theme">
            <Sun className="w-4 h-4" />
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={handleLogout} aria-label="Sign out">
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-20 md:pb-0">
        <Outlet />
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 h-16 border-t border-[var(--border)] bg-[var(--surface)] flex items-center justify-around z-20">
        <Link
          to="/"
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] text-xs text-[var(--text-muted)]"
        >
          <Calendar className="w-5 h-5" />
          <span>Home</span>
        </Link>
        <Link
          to="/profile"
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] text-xs text-[var(--text-muted)]"
        >
          <User className="w-5 h-5" />
          <span>Profile</span>
        </Link>
      </nav>
    </div>
  );
}
