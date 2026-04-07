'use client';

import { useEffect, useState } from 'react';
import { apiRequest, readToken } from '../../../lib/api';
import { StatusBadge } from '../../../components/status-badge';

type DashboardResponse = {
  stats: {
    totalMonitors: number;
    upCount: number;
    degradedCount: number;
    downCount: number;
    pausedCount: number;
    uptimePercentage24h: number;
    averageLatencyMs: number;
  };
  monitors: Array<{
    id: string;
    name: string;
    targetUrl: string;
    status: 'UP' | 'DEGRADED' | 'DOWN' | 'PAUSED';
  }>;
  recentIncidents: Array<{
    id: string;
    status: 'OPEN' | 'RESOLVED';
    startedAt: string;
    resolvedAt: string | null;
  }>;
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = readToken();
    apiRequest<DashboardResponse>('/dashboard/summary', { token })
      .then(setData)
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      });
  }, []);

  if (error) {
    return <p className="error">{error}</p>;
  }

  if (!data) {
    return <p>Loading dashboard...</p>;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Operations Dashboard</h1>
          <p className="muted">Live overview of monitor health, performance, and active incidents.</p>
        </div>
      </div>

      <section className="stats-grid">
        <article className="card stat-card">
          <h3>Total Monitors</h3>
          <p className="stat-value">{data.stats.totalMonitors}</p>
        </article>
        <article className="card stat-card">
          <h3>24h Uptime</h3>
          <p className="stat-value">{data.stats.uptimePercentage24h}%</p>
        </article>
        <article className="card stat-card">
          <h3>Avg Latency</h3>
          <p className="stat-value">{data.stats.averageLatencyMs}ms</p>
        </article>
        <article className="card stat-card">
          <h3>Down Monitors</h3>
          <p className="stat-value">{data.stats.downCount}</p>
        </article>
      </section>

      <div className="two-col" style={{ marginTop: 14 }}>
        <section className="card">
          <h2>Current Status</h2>
          <table className="table" style={{ marginTop: 10 }}>
            <thead>
              <tr>
                <th>Name</th>
                <th>URL</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.monitors.map((monitor) => (
                <tr key={monitor.id}>
                  <td>{monitor.name}</td>
                  <td>{monitor.targetUrl}</td>
                  <td>
                    <StatusBadge status={monitor.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2>Recent Incidents</h2>
          <table className="table" style={{ marginTop: 10 }}>
            <thead>
              <tr>
                <th>Status</th>
                <th>Started</th>
                <th>Resolved</th>
              </tr>
            </thead>
            <tbody>
              {data.recentIncidents.length === 0 ? (
                <tr>
                  <td colSpan={3}>No incidents in recent history.</td>
                </tr>
              ) : (
                data.recentIncidents.map((incident) => (
                  <tr key={incident.id}>
                    <td>{incident.status}</td>
                    <td>{new Date(incident.startedAt).toLocaleString()}</td>
                    <td>{incident.resolvedAt ? new Date(incident.resolvedAt).toLocaleString() : 'Open'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
