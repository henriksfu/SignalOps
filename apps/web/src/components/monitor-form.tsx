'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiRequest, readToken } from '../lib/api';
import type { Monitor } from '../lib/types';

type MonitorFormProps = {
  mode: 'create' | 'edit';
  monitor?: Monitor;
};

type FormState = {
  name: string;
  targetUrl: string;
  method: Monitor['method'];
  intervalSeconds: number;
  timeoutMs: number;
  expectedMode: 'EXACT' | 'RANGE';
  expectedCode: number;
  expectedMin: number;
  expectedMax: number;
  degradedLatencyMs: number;
  failureThreshold: number;
  recoveryThreshold: number;
};

export function MonitorForm({ mode, monitor }: MonitorFormProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({
    name: monitor?.name ?? '',
    targetUrl: monitor?.targetUrl ?? 'https://',
    method: monitor?.method ?? 'GET',
    intervalSeconds: monitor?.intervalSeconds ?? 60,
    timeoutMs: monitor?.timeoutMs ?? 5000,
    expectedMode: monitor?.expectedStatusMode ?? 'EXACT',
    expectedCode: monitor?.expectedStatusCode ?? 200,
    expectedMin: monitor?.expectedStatusMin ?? 200,
    expectedMax: monitor?.expectedStatusMax ?? 299,
    degradedLatencyMs: monitor?.degradedLatencyMs ?? 2500,
    failureThreshold: 3,
    recoveryThreshold: 2,
  });

  const submit = async () => {
    try {
      setSaving(true);
      setError(null);
      const token = readToken();
      const body = {
        name: form.name,
        targetUrl: form.targetUrl,
        method: form.method,
        intervalSeconds: Number(form.intervalSeconds),
        timeoutMs: Number(form.timeoutMs),
        expectedStatus:
          form.expectedMode === 'EXACT'
            ? { mode: 'EXACT', exact: Number(form.expectedCode) }
            : { mode: 'RANGE', min: Number(form.expectedMin), max: Number(form.expectedMax) },
        requestHeaders: {},
        region: 'us-west-1',
        degradedLatencyMs: Number(form.degradedLatencyMs),
        failureThreshold: Number(form.failureThreshold),
        recoveryThreshold: Number(form.recoveryThreshold),
      };

      if (mode === 'create') {
        await apiRequest('/monitors', { method: 'POST', body, token });
      } else {
        await apiRequest(`/monitors/${monitor?.id}`, { method: 'PUT', body, token });
      }

      router.push('/monitors');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save monitor');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <h1>{mode === 'create' ? 'Create Monitor' : 'Edit Monitor'}</h1>
      <p className="muted">Define endpoint, timing, expected behavior, and failure thresholds.</p>
      {error ? <p className="error">{error}</p> : null}
      <div className="form-grid">
        <label>
          Name
          <input
            value={form.name}
            onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
          />
        </label>
        <label>
          Target URL
          <input
            value={form.targetUrl}
            onChange={(event) => setForm((prev) => ({ ...prev, targetUrl: event.target.value }))}
          />
        </label>
        <label>
          Method
          <select
            value={form.method}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, method: event.target.value as Monitor['method'] }))
            }
          >
            {['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map((method) => (
              <option key={method}>{method}</option>
            ))}
          </select>
        </label>
        <label>
          Interval (seconds)
          <input
            type="number"
            value={form.intervalSeconds}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, intervalSeconds: Number(event.target.value) }))
            }
          />
        </label>
        <label>
          Timeout (ms)
          <input
            type="number"
            value={form.timeoutMs}
            onChange={(event) => setForm((prev) => ({ ...prev, timeoutMs: Number(event.target.value) }))}
          />
        </label>
        <label>
          Degraded Latency (ms)
          <input
            type="number"
            value={form.degradedLatencyMs}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, degradedLatencyMs: Number(event.target.value) }))
            }
          />
        </label>
        <label>
          Failure Threshold
          <input
            type="number"
            value={form.failureThreshold}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, failureThreshold: Number(event.target.value) }))
            }
          />
        </label>
        <label>
          Recovery Threshold
          <input
            type="number"
            value={form.recoveryThreshold}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, recoveryThreshold: Number(event.target.value) }))
            }
          />
        </label>
      </div>

      <div className="inline-controls">
        <label>
          Expected Status
          <select
            value={form.expectedMode}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, expectedMode: event.target.value as 'EXACT' | 'RANGE' }))
            }
          >
            <option value="EXACT">Exact</option>
            <option value="RANGE">Range</option>
          </select>
        </label>
        {form.expectedMode === 'EXACT' ? (
          <label>
            Exact Code
            <input
              type="number"
              value={form.expectedCode}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, expectedCode: Number(event.target.value) }))
              }
            />
          </label>
        ) : (
          <>
            <label>
              Min
              <input
                type="number"
                value={form.expectedMin}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, expectedMin: Number(event.target.value) }))
                }
              />
            </label>
            <label>
              Max
              <input
                type="number"
                value={form.expectedMax}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, expectedMax: Number(event.target.value) }))
                }
              />
            </label>
          </>
        )}
      </div>

      <button className="primary" disabled={saving} onClick={submit} type="button">
        {saving ? 'Saving...' : mode === 'create' ? 'Create Monitor' : 'Save Changes'}
      </button>
    </div>
  );
}
