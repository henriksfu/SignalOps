export type MonitorStatus = 'UP' | 'DEGRADED' | 'DOWN' | 'PAUSED';

export type CheckOutcome = 'SUCCESS' | 'SOFT_FAILURE' | 'HARD_FAILURE';

export type TransitionType =
  | 'CREATED'
  | 'UP_TO_DEGRADED'
  | 'DEGRADED_TO_DOWN'
  | 'DOWN_TO_UP'
  | 'DEGRADED_TO_UP'
  | 'PAUSED'
  | 'RESUMED'
  | 'MANUAL';
