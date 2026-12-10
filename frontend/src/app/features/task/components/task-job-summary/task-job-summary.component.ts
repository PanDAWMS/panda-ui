import {
  Component,
  computed,
  input,
  InputSignal,
  model,
  ModelSignal,
  output,
  OutputEmitterRef,
  Signal,
} from '@angular/core';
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
import { JobStatesRow } from '../../../job/job.model';
import { JobSummaryMode, TaskJobSummary } from '../../task-job-summary.model';
import { orderByJobState } from '../../../job/utils/job-state-order';
import { ErrorInlineComponent } from '../../../../shared/components/error-inline/error-inline.component';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-task-job-summary',
  imports: [
    TitleCasePipe,
    RouterLink,
    MatCardModule,
    MatExpansionModule,
    MatIconModule,
    MatProgressBarModule,
    MatSlideToggleModule,
    BadgeComponent,
    ErrorInlineComponent,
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
  readonly showLegend: InputSignal<boolean> = input<boolean>(false);
  readonly mode: ModelSignal<JobSummaryMode> = model<JobSummaryMode>('drop');
  readonly retry = output<void>();

  readonly stateRows: Signal<JobStatesRow[]> = computed((): JobStatesRow[] =>
    (this.summary()?.states ?? []).map((row) => {
      const counts: StatusCount[] = orderByJobState(row.counts);
      return { category: row.category, total: counts.reduce((sum, c) => sum + c.count, 0), counts };
    }),
  );

  readonly errors: Signal<JobErrorCategorySummary[]> = computed(() => this.summary()?.errors ?? []);
  readonly nFailedJobs: Signal<number> = computed(() => this.errors().reduce((sum, e) => sum + e.count, 0));

  onAllAttemptsToggle(event: MatSlideToggleChange): void {
    this.mode.set(event.checked ? 'nodrop' : 'drop');
  }
}
