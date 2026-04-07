import { describe, expect, it } from 'vitest';
import { evaluateTransition } from './monitor-state.js';

describe('evaluateTransition', () => {
  it('transitions to DOWN when hard failures cross threshold', () => {
    const result = evaluateTransition({
      currentStatus: 'UP',
      isPaused: false,
      responseStatus: 500,
      latencyMs: 120,
      errorReason: 'Internal server error',
      meetsStatusExpectation: false,
      timeoutMs: 5000,
      degradedLatencyMs: 2000,
      failureThreshold: 3,
      recoveryThreshold: 2,
      consecutiveFailures: 2,
      consecutiveSuccesses: 0,
      consecutiveDegraded: 0,
      consecutiveDegradedThreshold: 2,
    });

    expect(result.nextStatus).toBe('DOWN');
    expect(result.shouldOpenIncident).toBe(true);
    expect(result.outcome).toBe('HARD_FAILURE');
  });

  it('transitions to UP when recovery threshold is met', () => {
    const result = evaluateTransition({
      currentStatus: 'DOWN',
      isPaused: false,
      responseStatus: 200,
      latencyMs: 120,
      errorReason: null,
      meetsStatusExpectation: true,
      timeoutMs: 5000,
      degradedLatencyMs: 2000,
      failureThreshold: 3,
      recoveryThreshold: 2,
      consecutiveFailures: 0,
      consecutiveSuccesses: 1,
      consecutiveDegraded: 0,
      consecutiveDegradedThreshold: 2,
    });

    expect(result.nextStatus).toBe('UP');
    expect(result.shouldResolveIncident).toBe(true);
  });

  it('transitions to DEGRADED on repeated latency degradation', () => {
    const result = evaluateTransition({
      currentStatus: 'UP',
      isPaused: false,
      responseStatus: 200,
      latencyMs: 3000,
      errorReason: null,
      meetsStatusExpectation: true,
      timeoutMs: 5000,
      degradedLatencyMs: 2500,
      failureThreshold: 3,
      recoveryThreshold: 2,
      consecutiveFailures: 0,
      consecutiveSuccesses: 0,
      consecutiveDegraded: 1,
      consecutiveDegradedThreshold: 2,
    });

    expect(result.nextStatus).toBe('DEGRADED');
    expect(result.outcome).toBe('SOFT_FAILURE');
  });
});
