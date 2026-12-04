import { useEffect, useState } from 'react';
import { Command } from 'cmdk';
import { useNavigate } from 'react-router-dom';
import { Calendar, Moon, Search, User } from 'lucide-react';
import { useGroups } from '../../features/groups/queries.js';
import { applyThemePref } from '../../lib/theme.js';

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { data: groups = [] } = useGroups();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!open) return null;

  const go = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  const toggleTheme = () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyThemePref(cur === 'dark' ? 'light' : 'dark');
    setOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-[18vh] p-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Command Menu" className="w-full">
          <div className="flex items-center gap-2 px-3 border-b border-[var(--border)]">
            <Search className="w-4 h-4 text-[var(--text-muted)]" />
            <Command.Input
              autoFocus
              placeholder="Switch group or jump to..."
              className="w-full py-3 text-sm bg-transparent outline-none text-[var(--text)] placeholder:text-[var(--text-muted)]"
            />
          </div>
          <Command.List className="max-h-72 overflow-y-auto p-2 space-y-1 text-sm">
            <Command.Empty className="py-6 text-center text-xs text-[var(--text-muted)]">
              No results found.
            </Command.Empty>

            <Command.Group heading="Navigation" className="text-[11px] text-[var(--text-muted)] px-2 py-1">
              <Command.Item
                onSelect={() => go('/')}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg cursor-pointer aria-selected:bg-[var(--surface-2)] text-[var(--text)]"
              >
                <Calendar className="w-4 h-4" />
                <span>All Groups Dashboard</span>
              </Command.Item>
              <Command.Item
                onSelect={() => go('/profile')}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg cursor-pointer aria-selected:bg-[var(--surface-2)] text-[var(--text)]"
              >
                <User className="w-4 h-4" />
                <span>Profile &amp; Preferences</span>
              </Command.Item>
              <Command.Item
                onSelect={toggleTheme}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg cursor-pointer aria-selected:bg-[var(--surface-2)] text-[var(--text)]"
              >
                <Moon className="w-4 h-4" />
                <span>Toggle Light / Dark Theme</span>
              </Command.Item>
            </Command.Group>

            {groups.length > 0 && (
              <Command.Group heading="Groups" className="text-[11px] text-[var(--text-muted)] px-2 py-1">
                {groups.map((g) => (
                  <Command.Item
                    key={g.id}
                    value={`${g.name} ${g.emoji}`}
                    onSelect={() => go(`/g/${g.id}`)}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-lg cursor-pointer aria-selected:bg-[var(--surface-2)] text-[var(--text)]"
                  >
                    <span>{g.emoji}</span>
                    <span>{g.name}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
