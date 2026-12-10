import { Component, computed, input, InputSignal, Signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BadgeComponent } from '../badge/badge.component';
import { StatusCount } from '../../models/status.model';
import { formatPct, pctForStatus, totalCount } from '../../utils/calc-pct';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-progress-bar-segmented',
  imports: [CommonModule, MatTooltipModule, BadgeComponent],
  templateUrl: './progress-bar-segmented.component.html',
  styleUrl: './progress-bar-segmented.component.scss',
})
export class ProgressBarSegmentedComponent {
  // Array of status breakdowns: e.g. [{ status: 'done', count: 12 }, ...]
  counts: InputSignal<StatusCount[]> = input.required<StatusCount[]>();
  showLegend: InputSignal<boolean | null> = input<boolean | null>(false);
  showPct: InputSignal<boolean | null> = input<boolean | null>(false);
  title: InputSignal<string | null> = input<string | null>('');

  // Total steps for calculating percentage widths
  total: Signal<number> = computed(() => totalCount(this.counts()));
  // filter out 0 count
  countsToShow: Signal<StatusCount[]> = computed(() => this.counts().filter(({ count }) => count > 0));
  // progress percentage
  pctFinished: Signal<number | null> = computed(() => pctForStatus(this.counts(), 'finished', this.total()));
  pctFailed: Signal<number | null> = computed(() => pctForStatus(this.counts(), 'failed', this.total()));

  pctFinishedLabel: Signal<string> = computed(() => formatPct(this.pctFinished()));
  pctFailedLabel: Signal<string> = computed(() => formatPct(this.pctFailed()));
}
