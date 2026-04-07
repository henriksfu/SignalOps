import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SignalOps Uptime Monitor',
  description: 'Distributed uptime monitoring with incident alerting and timeline analytics.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
