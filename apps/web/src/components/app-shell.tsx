'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clearToken } from '../lib/api';

const navItems = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/monitors', label: 'Monitors' },
  { href: '/settings', label: 'Settings' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="app-shell">
      <aside className="side-nav">
        <div className="brand">
          <p className="brand-title">SignalOps</p>
          <p className="brand-subtitle">Distributed Uptime Monitor</p>
        </div>
        <nav>
          {navItems.map((item) => (
            <Link
              key={item.href}
              className={pathname.startsWith(item.href) ? 'nav-link active' : 'nav-link'}
              href={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <button
          className="logout"
          onClick={() => {
            clearToken();
            router.push('/auth/login');
          }}
          type="button"
        >
          Log Out
        </button>
      </aside>
      <main className="main-content">{children}</main>
    </div>
  );
}
