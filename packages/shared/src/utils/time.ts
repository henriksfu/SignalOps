export function nowIso(): string {
  return new Date().toISOString();
}

export function toSeconds(value: number): number {
  return Math.floor(value / 1000);
}
