'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiRequest, saveToken } from '../../../lib/api';

export default function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  return (
    <main className="auth-page">
      <section className="card auth-card">
        <h1>Create Account</h1>
        <p className="muted">Set up your monitoring workspace.</p>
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
              const data = await apiRequest<{ token: string }>('/auth/register', {
                method: 'POST',
                body: { email, password },
              });
              saveToken(data.token);
              router.push('/dashboard');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Registration failed');
            } finally {
              setLoading(false);
            }
          }}
          type="button"
        >
          {loading ? 'Creating...' : 'Create Account'}
        </button>
        <p className="auth-meta">
          Have an account? <Link href="/auth/login">Sign in</Link>
        </p>
      </section>
    </main>
  );
}
