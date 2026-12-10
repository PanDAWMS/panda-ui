import {
  AfterViewInit,
  Component,
  computed,
  inject,
  OnInit,
  signal,
  Signal,
  ViewChild,
  WritableSignal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { UtcDatePipe } from '../../../../shared/pipes/utc-date.pipe';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatPaginator, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDrawer, MatSidenavModule } from '@angular/material/sidenav';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSort, MatSortModule, Sort } from '@angular/material/sort';
import { ActivatedRoute, NavigationEnd, Router, Event as RouterEvent, RouterOutlet } from '@angular/router';
import { LoggingService } from '../../../../core/services/logging.service';
import { DurationPipe } from '../../../../shared/pipes/duration.pipe';
import { WORKFLOW_STATUS_OPTIONS, WorkflowItem } from '../../workflow.model';
import { WorkflowService } from '../../workflow.service';
import { BadgeComponent } from '../../../../shared/components/badge/badge.component';
import { ProgressBarSegmentedComponent } from '../../../../shared/components/progress-bar-segmented/progress-bar-segmented.component';
import { StatusCount } from '../../../../shared/models/status.model';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, finalize } from 'rxjs';
import { PageContext } from '../../../../shared/models/page-context.model';
import { DocsService } from '../../../aide/components/docs/docs.service';
import { FilterParams, FilterToolbarConfig } from '../../../search/search.model';
import { FilterToolbarComponent } from '../../../search/components/filter-toolbar/filter-toolbar.component';
import { cleanParams, withDefaultTimeRange } from '../../../search/search.utils';

const DOCS_WORKFLOW: PageContext = {
  pageTitle: 'PanDA Native Workflow',
  topics: [
    {
      id: 'workflow-definition',
      title: 'Workflow Definition',
      content:
        'A workflow is a set of tasks whose relationships are described by a directed acyclic graph (DAG). ' +
        'Each edge is directed from a parent task to a child task, where the child processes output data produced by the parent. ' +
        'A PanDA native workflow runs entirely inside the PanDA server and is described by a single YAML workflow description (WFD) file. ' +
        'The server parses the description, registers the workflow, its steps, and its data in the PanDA database, and drives execution using its workflow engine.',
    },
    {
      id: 'workflow-step',
      title: 'Workflow Step',
      content:
        'A workflow step is a node in the DAG and is defined by an arbitrary step name and a step definition. ' +
        'The step type defaults to prun and can also be workflow for a sub-workflow. ' +
        'A prun step is essentially a prun invocation together with the wiring that identifies its input data. ',
    },
    {
      id: 'workflow-data-availability',
      title: 'Data Availability',
      content:
        'A child step starts when the data it consumes is considered available. ' +
        'By default, the workflow engine waits until the parent step finishes, or until all of the parent output collections are closed and non-empty, so that the child receives the complete input. ' +
        'This behavior can be relaxed with workflow-level options so that child steps can start while their parents are still running.',
    },
  ],
};

@Component({
  selector: 'app-workflow-list',
  standalone: true,
  imports: [
    CommonModule,
    DurationPipe,
    MatSidenavModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatProgressSpinnerModule,
    BadgeComponent,
    FilterToolbarComponent,
    ProgressBarSegmentedComponent,
    RouterOutlet,
    UtcDatePipe,
  ],
  templateUrl: './workflow-list.component.html',
  styleUrls: ['./workflow-list.component.scss'],
})
export class WorkflowListComponent implements OnInit, AfterViewInit {
  private docsService = inject(DocsService);
  private log = inject(LoggingService).forContext('WorkflowListComponent');
  private router: Router = inject(Router);
  private route: ActivatedRoute = inject(ActivatedRoute);
  private workflowService: WorkflowService = inject(WorkflowService);

  protected readonly Math: Math = Math;

  displayedColumns: string[] = ['workflow', 'status', 'steps', 'progress', 'created', 'duration'];
  dataSource: MatTableDataSource<WorkflowItem> = new MatTableDataSource<WorkflowItem>();
  totalCount: number = 0;
  pageSize: number = 20;
  pageIndex: number = 0;
  currentSort: string = '-workflow_id';

  // Filter config
  filterConfig: FilterToolbarConfig = {
    time: {
      enabled: true,
      defaultPreset: '30d',
      maxDaysAllowed: 10 * 360,
    },
    fields: [
      {
        key: 'status',
        label: 'Status',
        type: 'select',
        options: WORKFLOW_STATUS_OPTIONS,
        multiple: true,
      },
      {
        key: 'name',
        label: 'Workflow name',
        type: 'text',
        maxLength: 256,
      },
    ],
  };
  currentFilterParams: FilterParams = {};

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild('drawer') drawer!: MatDrawer;

  isWorkflowsLoading: WritableSignal<boolean> = signal<boolean>(true);

  // Track router navigation events to drive drawer state reactivity
  private currentUrl: Signal<RouterEvent | undefined> = toSignal(
    this.router.events.pipe(filter((e: RouterEvent): e is NavigationEnd => e instanceof NavigationEnd)),
  );

  // Replace selectedWorkflow with activeWorkflowId signal
  activeWorkflowId: Signal<number | null> = computed((): number | null => {
    this.currentUrl();
    const childRoute = this.route.firstChild;
    const id = childRoute?.snapshot.paramMap.get('id');
    return id ? +id : null;
  });

  // Drawer opens automatically when child route /workflows/:id is active
  isDrawerOpen: Signal<boolean> = computed((): boolean => {
    this.currentUrl(); // Trigger reactivity on navigation change
    return this.route.firstChild !== null;
  });

  ngOnInit(): void {
    this.docsService.setPageContext(DOCS_WORKFLOW);
    // URL is the single source of truth for filters: the filter toolbar writes them to the URL,
    // and direct links / back-forward navigation land here too
    this.route.queryParams.subscribe((params) => {
      const { page, page_size, ordering, ...filters } = params;
      this.currentFilterParams = withDefaultTimeRange(filters as FilterParams, this.filterConfig.time);
      // Reset pagination when filters change
      this.pageIndex = 0;
      if (this.paginator) {
        this.paginator.pageIndex = 0;
      }
      this.currentSort = ordering ?? '-workflow_id';
      this.loadWorkflows();
    });
  }

  ngAfterViewInit(): void {
    if (this.sort) {
      this.sort.sortChange.subscribe((sortState: Sort) => {
        this.handleSortChange(sortState);
      });
    }
  }

  loadWorkflows(): void {
    this.isWorkflowsLoading.set(true);

    // build query params for an API call
    const activeFilters = cleanParams(this.currentFilterParams);
    const queryParams = {
      page: this.pageIndex + 1,
      page_size: this.pageSize,
      ordering: this.currentSort,
      ...activeFilters,
    };
    this.log.debug(`Params: ${JSON.stringify(queryParams)}`);

    // Call WorkflowService using 1-based page numbers for DRF
    this.workflowService
      .getWorkflows(queryParams)
      .pipe(finalize(() => this.isWorkflowsLoading.set(false)))
      .subscribe((response) => {
        this.dataSource.data = response.results ?? [];
        this.totalCount = response.count ?? 0;
        this.isWorkflowsLoading.set(false);
        this.log.debug(`Loaded ${this.totalCount} workflows`);
      });
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadWorkflows();
  }

  // Row click navigates to child route /workflows/panel/:id
  onRowClick(workflow: WorkflowItem): void {
    this.router.navigate(['panel', workflow.workflow_id], { relativeTo: this.route, queryParamsHandling: 'preserve' });
  }

  // Closing drawer navigates back to base route /workflows
  closeDetails(): void {
    this.router.navigate(['/workflows'], { queryParamsHandling: 'preserve' });
  }

  onDrawerClosed(): void {
    this.closeDetails();
  }

  getStepStatusCounts(row: WorkflowItem): StatusCount[] {
    if (!row.total_steps) return [];
    return [
      { status: 'pending', count: row.pending_steps },
      { status: 'active', count: row.active_steps },
      { status: 'done', count: row.completed_steps },
      { status: 'failed', count: row.failed_steps },
    ];
  }

  private handleSortChange(sortState: Sort): void {
    const totalPages: number = Math.ceil(this.totalCount / this.pageSize);

    if (totalPages > 1) {
      this.pageIndex = 0;
      if (this.paginator) {
        this.paginator.pageIndex = 0;
      }

      if (!sortState.active || sortState.direction === '') {
        this.currentSort = '-workflow_id';
      } else {
        const prefix: string = sortState.direction === 'desc' ? '-' : '';
        this.currentSort = `${prefix}${sortState.active}`;
      }
      this.loadWorkflows();
    } else {
      if (this.dataSource) {
        this.dataSource.sort = this.sort;
      }
    }
  }
}
