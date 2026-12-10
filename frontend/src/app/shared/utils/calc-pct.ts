import { StatusCount } from '../models/status.model';

export function totalCount(counts: readonly StatusCount[]): number {
  return counts.reduce((sum, c) => sum + c.count, 0);
}

export function pctForStatus(
  counts: readonly StatusCount[],
  status: string,
  total: number = totalCount(counts),
): number | null {
  if (!total) {
    return null;
  }
  const n = counts.find((c) => c.status === status)?.count ?? 0;
  return (n / total) * 100;
}

/** Human-readable pct: '–', '<0.1%', '4.2%', '57%', '>99.9%', '100%'. */
export function formatPct(p: number | null): string {
  if (p === null) {
    return '–';
  }
  if (p === 0) {
    return '0%';
  }
  if (p > 0 && p < 0.1) {
    return '<0.1%';
  } // show 0.1 if it is less but not 0
  if (p < 100 && p > 99.9) {
    return '>99.9%';
  } // don't show 100% while something is still running
  return `${p.toFixed(p < 10 ? 1 : 0)}%`;
}
