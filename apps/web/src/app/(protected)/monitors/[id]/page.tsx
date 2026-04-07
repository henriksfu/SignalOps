'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, readToken } from '../../../../lib/api';
import type { CheckResult, Incident, Monitor } from '../../../../lib/types';
import { StatusBadge } from '../../../../components/status-badge';

type IncidentResponse = {
  incidents: Incident[];
};

export default function MonitorDetailsPage() {
  const params = useParams<{ id: string }>();
  const [monitor, setMonitor] = useState<Monitor | null>(null);
  const [checks, setChecks] = useState<CheckResult[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = readToken();
    Promise.all([
      apiRequest<{ monitor: Monitor }>(`/monitors/${params.id}`, { token }),
      apiRequest<{ checkResults: CheckResult[] }>(`/monitors/${params.id}/check-results?limit=120`, { token }),
      apiRequest<IncidentResponse>(`/monitors/${params.id}/incidents`, { token }),
    ])
      .then(([monitorRes, checkRes, incidentRes]) => {
        setMonitor(monitorRes.monitor);
        setChecks(checkRes.checkResults);
        setIncidents(incidentRes.incidents);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load monitor details'));
  }, [params.id]);

  const chartData = useMemo(
    () =>
      [...checks]
        .reverse()
        .map((check) => ({
          time: new Date(check.checkedAt).toLocaleTimeString(),
          latency: check.latencyMs ?? 0,
        })),
    [checks],
  );

  if (error) {
    return <p className="error">{error}</p>;
  }

  if (!monitor) {
    return <p>Loading monitor details...</p>;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{monitor.name}</h1>
          <p className="muted">{monitor.targetUrl}</p>
        </div>
        <div className="actions">
          <StatusBadge status={monitor.status} />
          <Link className="secondary" href={`/monitors/${monitor.id}/incidents`}>
            Incidents
          </Link>
          <Link className="secondary" href={`/monitors/${monitor.id}/edit`}>
            Edit
          </Link>
        </div>
      </div>

      <div className="two-col">
        <section className="card">
          <h2>Latency History</h2>
          <p className="muted">Latest 120 checks from the worker timeline.</p>
          <div style={{ height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="latencyGradient" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor="#0f5f49" stopOpacity={0.75} />
                    <stop offset="95%" stopColor="#0f5f49" stopOpacity={0.1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#d8d0c0" />
                <XAxis dataKey="time" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="latency" stroke="#0f5f49" fill="url(#latencyGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card">
          <h2>Recent Checks</h2>
          <table className="table" style={{ marginTop: 8 }}>
            <thead>
              <tr>
                <th>Time</th>
                <th>Status</th>
                <th>Latency</th>
                <th>Outcome</th>
              </tr>
            </thead>
            <tbody>
              {checks.slice(0, 12).map((check) => (
                <tr key={check.id}>
                  <td>{new Date(check.checkedAt).toLocaleString()}</td>
                  <td>{check.responseStatus ?? 'n/a'}</td>
                  <td>{check.latencyMs ?? 'n/a'}</td>
                  <td>{check.outcome}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="card" style={{ marginTop: 14 }}>
        <h2>Incident Timeline</h2>
        <table className="table" style={{ marginTop: 8 }}>
          <thead>
            <tr>
              <th>Status</th>
              <th>Start</th>
              <th>Resolved</th>
              <th>Cause</th>
            </tr>
          </thead>
          <tbody>
            {incidents.length === 0 ? (
              <tr>
                <td colSpan={4}>No incidents recorded yet.</td>
              </tr>
            ) : (
              incidents.map((incident) => (
                <tr key={incident.id}>
                  <td>{incident.status}</td>
                  <td>{new Date(incident.startedAt).toLocaleString()}</td>
                  <td>{incident.resolvedAt ? new Date(incident.resolvedAt).toLocaleString() : 'Open'}</td>
                  <td>{incident.rootCause ?? '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
