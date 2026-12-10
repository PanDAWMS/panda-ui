import { JOB_STATES } from '../job.model';
import { StatusCount } from '../../../shared/models/status.model';

/** Status counts in the order of the job lifecycle; unknown statuses last, alphabetically */
export function orderByJobState(counts: Record<string, number>): StatusCount[] {
  const order = new Map<string, number>(JOB_STATES.map((state, i) => [state, i]));
  return Object.entries(counts)
    .map(([status, count]) => ({ status, count }))
    .sort(
      (a, b) =>
        (order.get(a.status) ?? order.size) - (order.get(b.status) ?? order.size) || a.status.localeCompare(b.status),
    );
}
