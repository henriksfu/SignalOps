'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { readToken } from '../lib/api';

export function useAuthGuard() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const value = readToken();
    if (!value) {
      router.push('/auth/login');
      return;
    }
    setToken(value);
    setReady(true);
  }, [router]);

  return { ready, token };
}
