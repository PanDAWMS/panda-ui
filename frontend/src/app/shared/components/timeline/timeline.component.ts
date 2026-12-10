import { Component, DestroyRef, afterNextRender, computed, inject, input, signal } from '@angular/core';
import {
  TIMELINE_MIN_SHARE,
  TIMELINE_PENDING_SHARE,
  TIMELINE_TICK_MS,
  TimelinePoint,
  TimelineSegmentState,
  TimelineView,
} from './timeline.model';
import { formatAgo, formatDuration, formatUtcDate, parseUtc, utcDay } from '../../utils/format-date';

@Component({
  selector: 'app-timeline',
  imports: [],
  templateUrl: './timeline.component.html',
  styleUrl: './timeline.component.scss',
})
export class TimelineComponent {
  readonly points = input.required<TimelinePoint[]>();
  readonly status = input<string>();
  readonly emphasize = input<number>(); // thick segment; default = last

  private readonly destroyRef = inject(DestroyRef);
  private readonly now = signal(Date.now());

  constructor() {
    afterNextRender(() => {
      const id = setInterval(() => this.now.set(Date.now()), TIMELINE_TICK_MS);
      this.destroyRef.onDestroy(() => clearInterval(id));
    });
  }

  protected readonly view = computed<TimelineView>(() => {
    const now = this.now();
    const pts = this.points().map((p) => ({ ...p, ms: parseUtc(p.time) }));
    const firstDay = pts[0]?.ms != null ? utcDay(pts[0].ms) : null;

    const labels = pts.map((p, i) => {
      const sameDay = i > 0 && p.ms != null && utcDay(p.ms) === firstDay;
      const full = p.ms != null ? formatUtcDate(p.ms) : null;
      return {
        label: p.label,
        text: full && sameDay ? full.slice(11) : full, // 'HH:mm' when same UTC day
        showUtc: i === 0 && p.ms != null,
      };
    });

    const segs = pts.slice(0, -1).map((p, i) => {
      const next = pts.slice(i + 1).find((x) => x.ms != null)?.ms ?? null;
      const state: TimelineSegmentState = p.ms == null ? 'pending' : next != null ? 'done' : 'live';
      const phase = state === 'live' ? p.livePhase ?? p.phase : p.phase;
      return {
        state,
        ms: p.ms == null ? 0 : (next ?? now) - p.ms,
        text: p.ms != null && phase ? `${phase} ${formatDuration(p.ms, next ?? now)}` : null,
      };
    });

    const total = Math.max(
      segs.reduce((a, s) => a + s.ms, 0),
      1,
    );
    const emph = this.emphasize() ?? segs.length - 1;
    const last = pts.at(-1);

    const summary = [
      ...segs.map((s) => s.text),
      last?.ms != null ? `${this.status() ?? last.label.toLowerCase()} ${formatAgo(last.ms, now)}` : null,
    ]
      .filter(Boolean)
      .join(' · ');

    return {
      labels,
      dots: pts.map((p) => p.ms != null),
      segments: segs.map((s, i) => {
        const emphasized = i === emph && s.state !== 'pending';
        return {
          grow: s.state === 'pending' ? TIMELINE_PENDING_SHARE : Math.max(s.ms / total, TIMELINE_MIN_SHARE),
          cls: [emphasized ? 'h-1 tone-bg' : 'h-0.5 track-bg', emphasized && s.state === 'live' ? 'live' : ''].join(
            ' ',
          ),
        };
      }),
      summary,
    };
  });

  protected readonly toneColor = computed(
    () => `var(--status-${this.status() ?? 'neutral'}-color, var(--status-neutral-color))`,
  );
}
