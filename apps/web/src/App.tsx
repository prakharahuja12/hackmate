import { useQuery } from '@tanstack/react-query';
import { apiFetch } from './lib/api.js';
import { applyThemePref, getStoredThemePref } from './lib/theme.js';
import { useState } from 'react';
import type { ThemePref } from '@hackmate/shared';

interface HealthResponse {
  ok: boolean;
  api: boolean;
  db: boolean;
}

export function App() {
  const [theme, setTheme] = useState<ThemePref>(() => getStoredThemePref());
  const health = useQuery({
    queryKey: ['healthz'],
    queryFn: () => apiFetch<HealthResponse>('/api/v1/healthz'),
  });

  const cycleTheme = () => {
    const next: ThemePref = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light';
    setTheme(next);
    applyThemePref(next);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[var(--bg)] text-[var(--text)]">
      <div className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold tracking-tight">HackMate</h1>
          <button
            type="button"
            onClick={cycleTheme}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-[var(--border)] bg-[var(--surface-2)] hover:opacity-90 cursor-pointer"
          >
            Theme: {theme}
          </button>
        </div>
        <p className="text-sm text-[var(--text-muted)]">
          Collaborative hackathon &amp; event calendar.
        </p>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-sm tabular-nums">
          {health.isLoading && <span>Checking stack status...</span>}
          {health.isError && <span className="text-[var(--danger)]">API unreachable</span>}
          {health.data && (
            <div className="flex items-center gap-3">
              <span className={health.data.api ? 'text-[var(--success)]' : 'text-[var(--danger)]'}>
                API {health.data.api ? 'ok' : 'down'}
              </span>
              <span className="text-[var(--text-muted)]">/</span>
              <span className={health.data.db ? 'text-[var(--success)]' : 'text-[var(--danger)]'}>
                DB {health.data.db ? 'ok' : 'down'}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
