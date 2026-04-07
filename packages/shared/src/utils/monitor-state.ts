import type { MonitorStatus } from '../types/monitor.js';
import type { CheckClassification } from '../types/check.js';

export type TransitionInput = {
  currentStatus: MonitorStatus;
  isPaused: boolean;
  responseStatus: number | null;
  latencyMs: number | null;
  errorReason: string | null;
  meetsStatusExpectation: boolean;
  timeoutMs: number;
  degradedLatencyMs: number;
  failureThreshold: number;
  recoveryThreshold: number;
  consecutiveFailures: number;
  consecutiveSuccesses: number;
  consecutiveDegraded: number;
  consecutiveDegradedThreshold: number;
};

function classifyOutcome(input: TransitionInput): 'SUCCESS' | 'SOFT_FAILURE' | 'HARD_FAILURE' {
  if (input.errorReason) {
    return 'HARD_FAILURE';
  }

  if (!input.meetsStatusExpectation) {
    return 'HARD_FAILURE';
  }

  if (input.latencyMs !== null && input.latencyMs > input.degradedLatencyMs) {
    return 'SOFT_FAILURE';
  }

  return 'SUCCESS';
}

export function evaluateTransition(input: TransitionInput): CheckClassification {
  if (input.isPaused) {
    return {
      success: true,
      status: input.responseStatus,
      latencyMs: input.latencyMs,
      errorReason: null,
      errorCode: null,
      outcome: 'SUCCESS',
      nextStatus: 'PAUSED',
      transitionReason: 'Monitor paused',
      shouldOpenIncident: false,
      shouldResolveIncident: false,
    };
  }

  const outcome = classifyOutcome(input);
  const hardFailure = outcome === 'HARD_FAILURE';
  const softFailure = outcome === 'SOFT_FAILURE';
  const success = outcome === 'SUCCESS';

  const nextConsecutiveFailures = hardFailure ? input.consecutiveFailures + 1 : 0;
  const nextConsecutiveSuccesses = success ? input.consecutiveSuccesses + 1 : 0;
  const nextConsecutiveDegraded = softFailure ? input.consecutiveDegraded + 1 : 0;

  if (hardFailure && nextConsecutiveFailures >= input.failureThreshold) {
    return {
      success: false,
      status: input.responseStatus,
      latencyMs: input.latencyMs,
      errorReason: input.errorReason ?? 'Status expectation failed',
      errorCode: input.errorReason ? 'NETWORK_OR_RUNTIME_ERROR' : 'STATUS_MISMATCH',
      outcome,
      nextStatus: 'DOWN',
      transitionReason: 'Failure threshold exceeded',
      shouldOpenIncident: input.currentStatus !== 'DOWN',
      shouldResolveIncident: false,
    };
  }

  if (softFailure && nextConsecutiveDegraded >= input.consecutiveDegradedThreshold) {
    return {
      success: false,
      status: input.responseStatus,
      latencyMs: input.latencyMs,
      errorReason: `Latency exceeded threshold (${input.degradedLatencyMs}ms)`,
      errorCode: 'LATENCY_DEGRADED',
      outcome,
      nextStatus: 'DEGRADED',
      transitionReason: 'Latency degraded threshold exceeded',
      shouldOpenIncident: input.currentStatus === 'UP',
      shouldResolveIncident: false,
    };
  }

  if (success && input.currentStatus !== 'UP' && nextConsecutiveSuccesses >= input.recoveryThreshold) {
    return {
      success: true,
      status: input.responseStatus,
      latencyMs: input.latencyMs,
      errorReason: null,
      errorCode: null,
      outcome,
      nextStatus: 'UP',
      transitionReason: 'Recovery threshold met',
      shouldOpenIncident: false,
      shouldResolveIncident: true,
    };
  }

  return {
    success: !hardFailure,
    status: input.responseStatus,
    latencyMs: input.latencyMs,
    errorReason: hardFailure ? input.errorReason ?? 'Request failed' : null,
    errorCode: hardFailure ? 'REQUEST_FAILED' : null,
    outcome,
    nextStatus: input.currentStatus,
    transitionReason: 'State unchanged',
    shouldOpenIncident: false,
    shouldResolveIncident: false,
  };
}
