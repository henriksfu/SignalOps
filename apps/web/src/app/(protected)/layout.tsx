'use client';

import { useAuthGuard } from '../../hooks/use-auth-guard';
import { AppShell } from '../../components/app-shell';

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { ready } = useAuthGuard();
  if (!ready) {
    return <div className="loader-page">Loading workspace...</div>;
  }
  return <AppShell>{children}</AppShell>;
}
