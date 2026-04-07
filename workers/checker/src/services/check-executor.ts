import type { HttpMethod, Monitor } from '@prisma/client';

function normalizeHeaders(headers: unknown): Record<string, string> {
  if (!headers || typeof headers !== 'object') {
    return {};
  }

  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
    if (typeof value === 'string') {
      normalized[key] = value;
    }
  }
  return normalized;
}

function matchesExpectedStatus(monitor: Monitor, status: number): boolean {
  if (monitor.expectedStatusMode === 'EXACT') {
    return status === monitor.expectedStatusCode;
  }

  const min = monitor.expectedStatusMin ?? 200;
  const max = monitor.expectedStatusMax ?? 299;
  return status >= min && status <= max;
}

export type ExecutedCheck = {
  responseStatus: number | null;
  latencyMs: number | null;
  meetsStatusExpectation: boolean;
  errorReason: string | null;
};

export async function executeCheck(monitor: Monitor): Promise<ExecutedCheck> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), monitor.timeoutMs);
  const startedAt = Date.now();

  try {
    const response = await fetch(monitor.targetUrl, {
      method: monitor.method as HttpMethod,
      headers: normalizeHeaders(monitor.requestHeaders),
      ...(monitor.requestBody ? { body: monitor.requestBody } : {}),
      signal: controller.signal,
    });
    const latencyMs = Date.now() - startedAt;

    return {
      responseStatus: response.status,
      latencyMs,
      meetsStatusExpectation: matchesExpectedStatus(monitor, response.status),
      errorReason: null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown request failure';
    return {
      responseStatus: null,
      latencyMs: null,
      meetsStatusExpectation: false,
      errorReason: message,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
