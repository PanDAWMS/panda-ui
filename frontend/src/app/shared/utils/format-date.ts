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

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Formats a timestamp in UTC with a small pattern subset: yyyy, MMM, MM, dd, d, HH, mm, ss.
 * Reads UTC getters only (Angular's formatDate with 'UTC' goes through local time and is off by
 * an hour inside the browser's DST gap).
 */
export function formatUtc(v: DateInput, pattern = 'yyyy-MM-dd HH:mm'): string | null {
  const ms = parseUtc(v);
  if (ms == null) return null;
  const d = new Date(ms);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return pattern.replace(/yyyy|MMM|MM|dd|d|HH|mm|ss/g, (token) => {
    switch (token) {
      case 'yyyy':
        return String(d.getUTCFullYear());
      case 'MMM':
        return MONTHS_SHORT[d.getUTCMonth()];
      case 'MM':
        return pad(d.getUTCMonth() + 1);
      case 'dd':
        return pad(d.getUTCDate());
      case 'd':
        return String(d.getUTCDate());
      case 'HH':
        return pad(d.getUTCHours());
      case 'mm':
        return pad(d.getUTCMinutes());
      default:
        return pad(d.getUTCSeconds());
    }
  });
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

/**
 * UTC calendar day → 'yyyy-MM-dd'.
 * Datepicker values are UTC-midnight Dates (see UtcDateAdapter);
 * strings are expected to already start with 'yyyy-MM-dd'.
 */
export function toIsoDay(v: Date | string | null | undefined): string | null {
  if (v == null || v === '') return null;
  if (typeof v === 'string') return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null;
  return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10);
}

/** 'yyyy-MM-dd' → UTC-midnight Date of that day (what the UTC datepicker expects). */
export function fromIsoDay(v: string | null | undefined): Date | null {
  const m = v ? /^(\d{4})-(\d{2})-(\d{2})/.exec(v) : null;
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
}

/** 'yyyy-MM-dd' → 'Dec 1'. */
export function formatIsoDayShort(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
