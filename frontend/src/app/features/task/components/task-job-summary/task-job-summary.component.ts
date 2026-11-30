import { Component, computed, input, InputSignal, output, OutputEmitterRef, Signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleChange, MatSlideToggleModule } from '@angular/material/slide-toggle';
import { BadgeComponent } from '../../../../shared/components/badge/badge.component';
import { ProgressBarSegmentedComponent } from '../../../../shared/components/progress-bar-segmented/progress-bar-segmented.component';
import { StatusCount } from '../../../../shared/models/status.model';
import { PluralizePipe } from '../../../../shared/pipes/pluralize';
import { JobErrorCategorySummary } from '../../../job/job-error-category.model';
import { JOB_STATES, JobCategory } from '../../../job/job.model';
import { JobSummaryMode, TaskJobSummary } from '../../task-job-summary.model';

export type JobStatesRow = {
  category: JobCategory;
  total: number;
  counts: StatusCount[];
};

@Component({
  selector: 'app-task-job-summary',
  imports: [
    TitleCasePipe,
    RouterLink,
    MatCardModule,
    MatExpansionModule,
    MatProgressBarModule,
    MatSlideToggleModule,
    BadgeComponent,
    ProgressBarSegmentedComponent,
    PluralizePipe,
  ],
  templateUrl: './task-job-summary.component.html',
  styleUrl: './task-job-summary.component.scss',
})
export class TaskJobSummaryComponent {
  readonly summary: InputSignal<TaskJobSummary | null> = input<TaskJobSummary | null>(null);
  readonly isLoading: InputSignal<boolean> = input<boolean>(false);
  readonly error: InputSignal<Error | undefined> = input<Error | undefined>(undefined);
  readonly mode: InputSignal<JobSummaryMode> = input<JobSummaryMode>('drop');
  readonly modeChange: OutputEmitterRef<JobSummaryMode> = output<JobSummaryMode>();

  readonly stateRows: Signal<JobStatesRow[]> = computed((): JobStatesRow[] =>
    (this.summary()?.states ?? []).map((row) => {
      const counts = orderByJobState(row.counts);
      return { category: row.category, total: counts.reduce((sum, c) => sum + c.count, 0), counts };
    }),
  );

  readonly errors: Signal<JobErrorCategorySummary[]> = computed(() => this.summary()?.errors ?? []);
  readonly nFailedJobs: Signal<number> = computed(() => this.errors().reduce((sum, e) => sum + e.count, 0));

  onAllAttemptsToggle(event: MatSlideToggleChange): void {
    this.modeChange.emit(event.checked ? 'nodrop' : 'drop');
  }
}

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
