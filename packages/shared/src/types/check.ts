import type { MonitorStatus } from './monitor.js';

export type CheckClassification = {
  success: boolean;
  status: number | null;
  latencyMs: number | null;
  errorReason: string | null;
  errorCode: string | null;
  outcome: 'SUCCESS' | 'SOFT_FAILURE' | 'HARD_FAILURE';
  nextStatus: MonitorStatus;
  transitionReason: string;
  shouldOpenIncident: boolean;
  shouldResolveIncident: boolean;
};
