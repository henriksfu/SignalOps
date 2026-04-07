'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest, readToken } from '../../../lib/api';
import type { Monitor } from '../../../lib/types';
import { StatusBadge } from '../../../components/status-badge';

export default function MonitorsPage() {
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const load = async () => {
    try {
      const token = readToken();
      const response = await apiRequest<{ monitors: Monitor[] }>('/monitors', { token });
      setMonitors(response.monitors);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch monitors');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const performAction = async (id: string, action: 'pause' | 'resume' | 'delete') => {
    try {
      setActionLoadingId(id);
      const token = readToken();
      if (action === 'delete') {
        await apiRequest(`/monitors/${id}`, { method: 'DELETE', token });
        setMonitors((prev) => prev.filter((monitor) => monitor.id !== id));
      } else {
        await apiRequest(`/monitors/${id}/${action}`, { method: 'POST', token });
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} monitor`);
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Monitors</h1>
          <p className="muted">Manage monitor checks, schedules, and alert behavior.</p>
        </div>
        <Link className="primary" href="/monitors/new">
          New Monitor
        </Link>
      </div>
      {error ? <p className="error">{error}</p> : null}
      <section className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Target</th>
              <th>Interval</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {monitors.length === 0 ? (
              <tr>
                <td colSpan={5}>No monitors yet.</td>
              </tr>
            ) : (
              monitors.map((monitor) => (
                <tr key={monitor.id}>
                  <td>{monitor.name}</td>
                  <td>{monitor.targetUrl}</td>
                  <td>{monitor.intervalSeconds}s</td>
                  <td>
                    <StatusBadge status={monitor.status} />
                  </td>
                  <td>
                    <div className="actions">
                      <Link className="secondary" href={`/monitors/${monitor.id}`}>
                        View
                      </Link>
                      <Link className="secondary" href={`/monitors/${monitor.id}/edit`}>
                        Edit
                      </Link>
                      {monitor.isPaused ? (
                        <button
                          className="secondary"
                          disabled={actionLoadingId === monitor.id}
                          onClick={() => void performAction(monitor.id, 'resume')}
                          type="button"
                        >
                          Resume
                        </button>
                      ) : (
                        <button
                          className="secondary"
                          disabled={actionLoadingId === monitor.id}
                          onClick={() => void performAction(monitor.id, 'pause')}
                          type="button"
                        >
                          Pause
                        </button>
                      )}
                      <button
                        className="danger"
                        disabled={actionLoadingId === monitor.id}
                        onClick={() => void performAction(monitor.id, 'delete')}
                        type="button"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
