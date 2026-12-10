import { DateInput } from '../../utils/format-date';

export interface TimelinePoint {
  label: string;
  time: DateInput;
  /** Phase from this point to the next, e.g. 'Queued'. */
  phase?: string;
  /** Wording while ongoing, e.g. 'Running for'. Defaults to phase. */
  livePhase?: string;
}

export type TimelineSegmentState = 'done' | 'live' | 'pending';

export interface TimelineView {
  labels: { label: string; text: string | null; showUtc: boolean }[];
  dots: boolean[];
  segments: { grow: number; cls: string }[];
  summary: string;
}

/** Refresh interval for ongoing phases. */
export const TIMELINE_TICK_MS = 60_000;
/** Minimum share of the bar for a phase, so short phases stay visible. */
export const TIMELINE_MIN_SHARE = 0.12;
/** Share of the bar for a phase that hasn't started. */
export const TIMELINE_PENDING_SHARE = 0.3;
