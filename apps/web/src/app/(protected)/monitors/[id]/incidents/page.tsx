'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiRequest, readToken } from '../../../../../lib/api';
import type { Incident } from '../../../../../lib/types';

type IncidentResponse = {
  incidents: Incident[];
};

export default function IncidentHistoryPage() {
  const params = useParams<{ id: string }>();
  const [incidents, setIncidents] = useState<Incident[]>([]);

  useEffect(() => {
    const token = readToken();
    apiRequest<IncidentResponse>(`/monitors/${params.id}/incidents`, { token }).then((response) =>
      setIncidents(response.incidents),
    );
  }, [params.id]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Incident History</h1>
          <p className="muted">Long-running timeline for this monitor.</p>
        </div>
        <Link className="secondary" href={`/monitors/${params.id}`}>
          Back to Monitor
        </Link>
      </div>
      <section className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Status</th>
              <th>Started</th>
              <th>Resolved</th>
              <th>Root Cause</th>
            </tr>
          </thead>
          <tbody>
            {incidents.map((incident) => (
              <tr key={incident.id}>
                <td>{incident.status}</td>
                <td>{new Date(incident.startedAt).toLocaleString()}</td>
                <td>{incident.resolvedAt ? new Date(incident.resolvedAt).toLocaleString() : 'Open'}</td>
                <td>{incident.rootCause ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
