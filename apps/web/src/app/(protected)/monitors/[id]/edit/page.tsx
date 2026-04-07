'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiRequest, readToken } from '../../../../../lib/api';
import type { Monitor } from '../../../../../lib/types';
import { MonitorForm } from '../../../../../components/monitor-form';

export default function EditMonitorPage() {
  const params = useParams<{ id: string }>();
  const [monitor, setMonitor] = useState<Monitor | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = readToken();
    apiRequest<{ monitor: Monitor }>(`/monitors/${params.id}`, { token })
      .then((response) => setMonitor(response.monitor))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load monitor'));
  }, [params.id]);

  if (error) {
    return <p className="error">{error}</p>;
  }

  if (!monitor) {
    return <p>Loading monitor...</p>;
  }

  return <MonitorForm mode="edit" monitor={monitor} />;
}
