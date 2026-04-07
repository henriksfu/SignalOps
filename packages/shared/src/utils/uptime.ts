export type UptimePoint = {
  success: boolean;
  checkedAt: Date;
};

export function calculateUptimePercentage(points: UptimePoint[]): number {
  if (points.length === 0) {
    return 100;
  }

  const up = points.filter((p) => p.success).length;
  return Number(((up / points.length) * 100).toFixed(2));
}

export function calculateAverageLatency(latencies: Array<number | null>): number {
  const values = latencies.filter((value): value is number => typeof value === 'number');
  if (values.length === 0) {
    return 0;
  }
  return Number((values.reduce((acc, value) => acc + value, 0) / values.length).toFixed(2));
}
