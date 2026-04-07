import clsx from 'clsx';
import type { MonitorStatus } from '../lib/types';

const styles: Record<MonitorStatus, string> = {
  UP: 'badge up',
  DEGRADED: 'badge degraded',
  DOWN: 'badge down',
  PAUSED: 'badge paused',
};

export function StatusBadge({ status }: { status: MonitorStatus }) {
  return <span className={clsx(styles[status])}>{status}</span>;
}
