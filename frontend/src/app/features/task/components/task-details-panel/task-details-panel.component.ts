import {
  Component,
  computed,
  inject,
  input,
  InputSignal,
  OnDestroy,
  output,
  OutputEmitterRef,
  signal,
  Signal,
  WritableSignal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable, of } from 'rxjs';
import { TaskService } from '../../task.service';
import { TaskItemDetail } from '../../task.model';
import { LoggingService } from '../../../../core/services/logging.service';
import { DocsService } from '../../../aide/components/docs/docs.service';
import { TaskOverviewComponent } from '../task-overview/task-overview.component';
import { DatasetItem } from '../../../dataset/dataset.model';
import { DatasetSummaryComponent } from '../../../dataset/components/dataset-summary/dataset-summary.component';
import { JobSummaryMode, TaskJobSummary } from '../../task-job-summary.model';
import { ErrorInlineComponent } from '../../../../shared/components/error-inline/error-inline.component';
import { TaskJobSummaryComponent } from '../task-job-summary/task-job-summary.component';

@Component({
  selector: 'app-task-details-panel',
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    TaskOverviewComponent,
    DatasetSummaryComponent,
    ErrorInlineComponent,
    TaskJobSummaryComponent,
  ],
  templateUrl: './task-details-panel.component.html',
  styleUrl: './task-details-panel.component.scss',
})
export class TaskDetailsPanelComponent implements OnDestroy {
  private log = inject(LoggingService);
  private docsService = new DocsService();
  private taskService = inject(TaskService);
  private router = inject(Router);

  // receives path parameter :id automatically from router
  readonly id: InputSignal<string> = input.required<string>();
  readonly closable: InputSignal<boolean> = input<boolean>(true);
  readonly closed: OutputEmitterRef<void> = output<void>();

  // fetch data automatically whenever the ID in the URL changes
  readonly effectiveId = computed(() => Number(this.id()) || null);
  taskResource = rxResource<TaskItemDetail | null, { id: number | null }>({
    params: () => ({ id: this.effectiveId() }),
    stream: ({ params }): Observable<TaskItemDetail | null> => {
      if (params.id === null) {
        return of(null);
      }
      return this.taskService.getTask(params.id);
    },
  });
  readonly isTaskLoading: Signal<boolean> = computed(() => this.taskResource.isLoading());
  readonly taskLoadingError = computed(() => this.taskResource.error() as Error | undefined);
  readonly taskDetails = computed(() => this.taskResource.value() ?? null);
  readonly isInputContainer = computed(() => {
    const params = this.taskDetails()?.params_json;
    return params !== null && params !== undefined && 'dsForIN' in params;
  });

  // Fetch datasets whenever the task ID changes
  datasetsResource = rxResource<DatasetItem[], { id: number | null }>({
    params: () => ({ id: this.effectiveId() }),
    stream: ({ params }): Observable<DatasetItem[]> => {
      if (params.id === null) {
        return of([]);
      }
      return this.taskService.getTaskDatasets(params.id);
    },
  });
  readonly datasets: Signal<DatasetItem[]> = computed(() => this.datasetsResource.value() ?? []);
  readonly isDatasetsLoading: Signal<boolean> = computed(() => this.datasetsResource.isLoading());
  readonly datasetsLoadingError: Signal<Error | undefined> = computed(
    () => this.datasetsResource.error() as Error | undefined,
  );

  // Job summary, re-fetched when the task ID or the mode (last attempts only / all attempts) changes
  readonly jobSummaryMode: WritableSignal<JobSummaryMode> = signal<JobSummaryMode>('drop');
  jobSummaryResource = rxResource<TaskJobSummary | null, { id: number | null; mode: JobSummaryMode }>({
    params: () => ({ id: this.effectiveId(), mode: this.jobSummaryMode() }),
    stream: ({ params }): Observable<TaskJobSummary | null> => {
      if (params.id === null) {
        return of(null);
      }
      return this.taskService.getTaskJobSummary(params.id, params.mode);
    },
  });
  readonly jobSummary: Signal<TaskJobSummary | null> = computed(() => this.jobSummaryResource.value() ?? null);
  readonly isJobSummaryLoading: Signal<boolean> = computed(() => this.jobSummaryResource.isLoading());
  readonly jobSummaryLoadingError: Signal<Error | undefined> = computed(
    () => this.jobSummaryResource.error() as Error | undefined,
  );

  onClose(): void {
    this.closed.emit();
    void this.router.navigate(['/tasks'], { queryParamsHandling: 'preserve' });
  }

  ngOnDestroy(): void {
    // Clear context when leaving the route
    this.docsService.setPageContext(null);
  }
}
