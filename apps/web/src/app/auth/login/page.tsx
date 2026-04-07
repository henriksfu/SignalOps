'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiRequest, saveToken } from '../../../lib/api';

export default function LoginPage() {
  const [email, setEmail] = useState('demo@uptime.local');
  const [password, setPassword] = useState('DemoPassword123!');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  return (
    <main className="auth-page">
      <section className="card auth-card">
        <h1>Sign In</h1>
        <p className="muted">Use your account to access monitors and incident analytics.</p>
        {error ? <p className="error">{error}</p> : null}
        <label>
          Email
          <input value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        <button
          className="primary"
          style={{ marginTop: 12 }}
          disabled={loading}
          onClick={async () => {
            try {
              setLoading(true);
              setError(null);
              const data = await apiRequest<{ token: string }>('/auth/login', {
                method: 'POST',
                body: { email, password },
              });
              saveToken(data.token);
              router.push('/dashboard');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Login failed');
            } finally {
              setLoading(false);
            }
          }}
          type="button"
        >
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
        <p className="auth-meta">
          No account? <Link href="/auth/register">Create one</Link>
        </p>
      </section>
    </main>
  );
}
