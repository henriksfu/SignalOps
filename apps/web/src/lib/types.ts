export type MonitorStatus = 'UP' | 'DEGRADED' | 'DOWN' | 'PAUSED';

export type Monitor = {
  id: string;
  name: string;
  targetUrl: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';
  status: MonitorStatus;
  isPaused: boolean;
  intervalSeconds: number;
  timeoutMs: number;
  degradedLatencyMs: number;
  expectedStatusMode: 'EXACT' | 'RANGE';
  expectedStatusCode: number | null;
  expectedStatusMin: number | null;
  expectedStatusMax: number | null;
  requestHeaders: Record<string, string> | null;
  requestBody: string | null;
  alertChannelId: string | null;
  alertChannel?: { id: string; name: string } | null;
  updatedAt: string;
};

export type Incident = {
  id: string;
  status: 'OPEN' | 'RESOLVED';
  startedAt: string;
  resolvedAt: string | null;
  rootCause: string | null;
};

export type CheckResult = {
  id: string;
  checkedAt: string;
  responseStatus: number | null;
  latencyMs: number | null;
  success: boolean;
  outcome: 'SUCCESS' | 'SOFT_FAILURE' | 'HARD_FAILURE';
  errorReason: string | null;
};
