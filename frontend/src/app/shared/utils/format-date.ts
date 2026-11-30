export type DateInput = string | number | Date | null | undefined;

/** API timestamps have no zone → treat as UTC. Dates/numbers pass through. */
export function parseUtc(v: DateInput): number | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v;
  if (v instanceof Date) return v.getTime();
  const ms = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(v) ? v : `${v}Z`).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/** 'yyyy-MM-dd' of the UTC day. */
export const utcDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** 'yyyy-MM-dd HH:mm' in UTC. */
export function formatUtcDate(v: DateInput): string | null {
  const ms = parseUtc(v);
  return ms == null ? null : new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
}

export function formatDuration(start?: DateInput, end?: DateInput): string {
  const startTime = parseUtc(start);
  if (startTime == null) return '—';
  const endTime = parseUtc(end) ?? Date.now();
  const diffMs = endTime - startTime;

  if (diffMs < 0) return '0s';

  const totalSeconds = Math.floor(diffMs / 1000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60) % 24;
  const days = Math.floor(totalMinutes / (60 * 24));

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (days === 0 && hours === 0) {
    if (minutes > 0) parts.push(`${minutes}m`);
    parts.push(`${seconds}s`);
  } else if (minutes > 0) {
    parts.push(`${minutes}m`);
  }
  return parts.join(' ');
}

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** '5 minutes ago', 'yesterday', '12 days ago'. */
export function formatAgo(v: DateInput, now = Date.now()): string | null {
  const ms = parseUtc(v);
  if (ms == null) return null;
  const minutes = Math.round((now - ms) / 60_000);
  if (minutes < 60) return rtf.format(-minutes, 'minute');
  if (minutes < 60 * 24) return rtf.format(-Math.round(minutes / 60), 'hour');
  return rtf.format(-Math.round(minutes / (60 * 24)), 'day');
}
