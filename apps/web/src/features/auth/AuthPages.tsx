import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button.js';
import { Input } from '../../components/ui/Input.js';
import { ApiClientError } from '../../lib/api.js';
import { useLogin, useSignup } from './queries.js';

function useNextPath(): string {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const next = params.get('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) {
    return next;
  }
  return '/';
}

export function LoginPage() {
  const navigate = useNavigate();
  const nextPath = useNextPath();
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login.mutateAsync({ email, password });
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Login failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg)] text-[var(--text)]">
      <div className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Sign in to HackMate</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Collaborative hackathon &amp; event planner
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label="Email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <Input
            label="Password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--danger)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--danger)]"
            >
              {error}
            </div>
          )}
          <Button type="submit" className="w-full" disabled={login.isPending}>
            {login.isPending ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <p className="text-xs text-center text-[var(--text-muted)]">
          No account yet?{' '}
          <Link
            to={`/signup${nextPath !== '/' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
            className="text-[var(--accent)] hover:underline font-medium"
          >
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}

export function SignupPage() {
  const navigate = useNavigate();
  const nextPath = useNextPath();
  const signup = useSignup();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    try {
      await signup.mutateAsync({
        displayName,
        email,
        password,
        timezone: detectedTz,
      });
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Sign up failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg)] text-[var(--text)]">
      <div className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Create your HackMate account</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Plan hackathons with your crew in real time
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label="Display name"
            type="text"
            required
            autoComplete="name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Ada Lovelace"
          />
          <Input
            label="Email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <Input
            label="Password (min 8 chars)"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--danger)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--danger)]"
            >
              {error}
            </div>
          )}
          <Button type="submit" className="w-full" disabled={signup.isPending}>
            {signup.isPending ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <p className="text-xs text-center text-[var(--text-muted)]">
          Already have an account?{' '}
          <Link
            to={`/login${nextPath !== '/' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
            className="text-[var(--accent)] hover:underline font-medium"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
