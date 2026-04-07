'use client';

import { useEffect, useState } from 'react';
import { apiRequest, readToken } from '../../../lib/api';

type AlertChannel = {
  id: string;
  name: string;
  provider: string;
  webhookUrl: string;
};

export default function SettingsPage() {
  const [channels, setChannels] = useState<AlertChannel[]>([]);
  const [name, setName] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadChannels = async () => {
    try {
      const token = readToken();
      const response = await apiRequest<{ channels: AlertChannel[] }>('/alert-channels', { token });
      setChannels(response.channels);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load channels');
    }
  };

  useEffect(() => {
    void loadChannels();
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Alert Channels</h1>
          <p className="muted">Configure Discord webhook destinations and validate notification delivery.</p>
        </div>
      </div>

      <div className="two-col">
        <section className="card">
          <h2>Create Channel</h2>
          {error ? <p className="error">{error}</p> : null}
          <label>
            Name
            <input value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label>
            Discord Webhook URL
            <input value={webhookUrl} onChange={(event) => setWebhookUrl(event.target.value)} />
          </label>
          <button
            className="primary"
            onClick={async () => {
              try {
                const token = readToken();
                await apiRequest('/alert-channels', {
                  method: 'POST',
                  token,
                  body: {
                    name,
                    webhookUrl,
                  },
                });
                setName('');
                setWebhookUrl('');
                await loadChannels();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to create channel');
              }
            }}
            style={{ marginTop: 12 }}
            type="button"
          >
            Save Channel
          </button>
        </section>
        <section className="card">
          <h2>Existing Channels</h2>
          <table className="table" style={{ marginTop: 8 }}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Provider</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {channels.length === 0 ? (
                <tr>
                  <td colSpan={3}>No channels configured.</td>
                </tr>
              ) : (
                channels.map((channel) => (
                  <tr key={channel.id}>
                    <td>{channel.name}</td>
                    <td>{channel.provider}</td>
                    <td>
                      <button
                        className="secondary"
                        onClick={async () => {
                          const token = readToken();
                          await apiRequest(`/alert-channels/${channel.id}/test`, {
                            method: 'POST',
                            token,
                          });
                        }}
                        type="button"
                      >
                        Send Test
                      </button>
                    </td>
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
