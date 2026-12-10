import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  InputSignal,
  ResourceRef,
  signal,
  Signal,
  WritableSignal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable, of } from 'rxjs';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TaskService } from '../../task.service';
import { TaskItemDetail } from '../../task.model';
import { DOCS_TASK } from '../../task.docs';
import { JobSummaryMode, TaskJobSummary } from '../../task-job-summary.model';
import { DocsService } from '../../../aide/components/docs/docs.service';
import { DatasetItem } from '../../../dataset/dataset.model';
import { TaskOverviewComponent } from '../task-overview/task-overview.component';
import { TaskJobSummaryComponent } from '../task-job-summary/task-job-summary.component';
import { TaskParamsListComponent } from '../task-params-list/task-params-list.component';
import { DatasetSummaryComponent } from '../../../dataset/components/dataset-summary/dataset-summary.component';
import { DatasetListComponent } from '../../../dataset/components/dataset-list/dataset-list.component';
import { ErrorInlineComponent } from '../../../../shared/components/error-inline/error-inline.component';

type TaskParams = {
  id: number | null;
};

type JobSummaryParams = {
  id: number | null;
  mode: JobSummaryMode;
};

@Component({
  selector: 'app-task',
  imports: [
    MatProgressSpinnerModule,
    ErrorInlineComponent,
    TaskOverviewComponent,
    TaskJobSummaryComponent,
    TaskParamsListComponent,
    DatasetSummaryComponent,
    DatasetListComponent,
  ],
  templateUrl: './task.component.html',
  styleUrl: './task.component.scss',
})
export class TaskComponent {
  private readonly taskService: TaskService = inject(TaskService);
  private readonly docsService: DocsService = inject(DocsService);

  readonly id: InputSignal<string> = input.required<string>();
  readonly effectiveId: Signal<number | null> = computed((): number | null => Number(this.id()) || null);

  // --- Task ---
  readonly taskResource: ResourceRef<TaskItemDetail | null | undefined> = rxResource<TaskItemDetail | null, TaskParams>(
    {
      params: (): TaskParams => ({ id: this.effectiveId() }),
      stream: ({ params }): Observable<TaskItemDetail | null> =>
        params.id === null ? of(null) : this.taskService.getTask(params.id),
    },
  );
  readonly isTaskLoading: Signal<boolean> = this.taskResource.isLoading;
  readonly taskLoadingError: Signal<Error | undefined> = this.taskResource.error;
  readonly taskDetails: Signal<TaskItemDetail | null> = computed((): TaskItemDetail | null =>
    this.taskResource.hasValue() ? this.taskResource.value() : null,
  );
  readonly isInputContainer: Signal<boolean> = computed((): boolean => {
    const params = this.taskDetails()?.params_json;
    return params !== null && typeof params === 'object' && 'dsForIN' in params;
  });

  // --- Datasets ---
  readonly datasetsResource: ResourceRef<DatasetItem[] | undefined> = rxResource<DatasetItem[], TaskParams>({
    params: (): TaskParams => ({ id: this.effectiveId() }),
    stream: ({ params }): Observable<DatasetItem[]> =>
      params.id === null ? of([]) : this.taskService.getTaskDatasets(params.id),
  });
  readonly isDatasetsLoading: Signal<boolean> = this.datasetsResource.isLoading;
  readonly datasetsLoadingError: Signal<Error | undefined> = this.datasetsResource.error;
  readonly datasets: Signal<DatasetItem[]> = computed((): DatasetItem[] =>
    this.datasetsResource.hasValue() ? this.datasetsResource.value() : [],
  );

  // --- Job summary (re-fetched when id or mode changes) ---
  readonly jobSummaryMode: WritableSignal<JobSummaryMode> = signal<JobSummaryMode>('drop');
  readonly jobSummaryResource: ResourceRef<TaskJobSummary | null | undefined> = rxResource<
    TaskJobSummary | null,
    JobSummaryParams
  >({
    params: (): JobSummaryParams => ({ id: this.effectiveId(), mode: this.jobSummaryMode() }),
    stream: ({ params }): Observable<TaskJobSummary | null> =>
      params.id === null ? of(null) : this.taskService.getTaskJobSummary(params.id, params.mode),
  });
  readonly isJobSummaryLoading: Signal<boolean> = this.jobSummaryResource.isLoading;
  readonly jobSummaryLoadingError: Signal<Error | undefined> = this.jobSummaryResource.error;
  readonly jobSummary: Signal<TaskJobSummary | null> = computed((): TaskJobSummary | null =>
    this.jobSummaryResource.hasValue() ? this.jobSummaryResource.value() : null,
  );

  constructor() {
    this.docsService.setPageContext(DOCS_TASK);
    inject(DestroyRef).onDestroy((): void => this.docsService.setPageContext(null));
  }
}
