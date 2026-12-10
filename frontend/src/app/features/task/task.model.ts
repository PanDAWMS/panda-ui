import { PaginationQueryParams } from '../../shared/models/pagination.model';
import { MultiselectOption } from '../../shared/models/option.model';
import { PageDefinition } from '../../layout/page-layout.model';

export const PENDING_STATUSES = ['registered', 'defined', 'pending', 'ready', 'paused'] as const;

export const ACTIVE_STATUSES = ['assigning', 'scouting', 'running', 'staging', 'exhausted', 'throttled'] as const;

export const TRANSITION_STATUSES = [
  'scouted',
  'prepared',
  'starting',
  'aborting',
  'finishing',
  'tobroken',
  'toretry',
  'toincexec',
  'rerefine',
  'topreprocess',
  'preprocessing',
  'staged',
] as const;

export const FINAL_STATUSES = ['done', 'finished', 'failed', 'cancelled', 'aborted', 'broken'] as const;
export const TASK_STATUSES = [
  ...PENDING_STATUSES,
  ...ACTIVE_STATUSES,
  ...TRANSITION_STATUSES,
  ...FINAL_STATUSES,
] as const;
export const TASK_STATUS_OPTIONS: MultiselectOption[] = [
  ...PENDING_STATUSES,
  ...ACTIVE_STATUSES,
  ...FINAL_STATUSES,
].map((status) => ({
  label: status,
  value: status,
}));
export const TASK_TYPE_OPTIONS: MultiselectOption[] = ['anal', 'prod'].map((k) => ({
  label: k,
  value: k,
}));

export type TaskItemDetail = {
  jeditaskid: number;
  taskname: string;
  status: string;
  superstatus?: string;
  username: string;
  reqid?: number;
  site?: string;
  prodsourcelabel?: string;
  workinggroup?: string;
  vo?: string;
  tasktype?: string;
  processingtype?: string;
  framework?: string;
  architecture?: string;
  transuses?: string;
  transhome?: string;
  transpath?: string;
  termcondition?: string;
  splitrule?: string;
  errordialog?: string;
  parent_tid?: number;
  eventservice?: number;
  campaign?: string;
  gshare?: string;
  nucleus?: string;
  requesttype?: string;
  resourcetype?: string;
  usejumbo?: string;
  container_name?: string;
  currentpriority?: number;
  taskpriority?: number;
  corecount?: number;
  attemptnr?: number;
  lockedby?: string;

  // timestamps - ISO string
  creationdate: string;
  starttime?: string;
  endtime?: string;
  frozentime?: string;
  statechangetime?: string;
  resquetime?: string;
  modificationtime: string;
  lockedtime?: string;

  // job related metrics
  walltime?: number;
  walltimeunit?: string;
  outdiskcount?: number;
  outdiskunit?: string;
  workdiskcount?: number;
  workdiskunit?: string;
  ramcount?: number;
  ramunit?: string;
  iointensity?: number;
  iointensityunit?: string;
  diskio?: number;
  diskiounit?: string;
  basewalltime?: number;
  cputime?: number;
  cputimeunit?: string;
  cpuefficiency?: number;
  memoryleakcore?: number;
  memoryleakx2?: number;

  // files counts
  files_total: number;
  files_finished: number;
  files_failed: number;
  files_missing: number;

  // definition JSON (value type is unknown: can be string, number, array or object)
  params_json: Record<string, unknown> | null;
};

export type TaskFieldsLight =
  | 'jeditaskid'
  | 'taskname'
  | 'status'
  | 'username'
  | 'processingtype'
  | 'framework'
  | 'currentpriority'
  | 'creationdate'
  | 'modificationtime'
  | 'files_total'
  | 'files_finished'
  | 'files_failed'
  | 'files_missing';

export type TaskItem = Pick<TaskItemDetail, TaskFieldsLight>;

export type TaskQueryParams = PaginationQueryParams &
  Partial<
    Pick<
      TaskItemDetail,
      'jeditaskid' | 'taskname' | 'status' | 'username' | 'tasktype' | 'processingtype' | 'framework' | 'creationdate'
    >
  > & {
    [key: string]: unknown;
  };

export type TaskDetailField = {
  key: keyof TaskItemDetail;
  label: string;
  value: unknown;
  url?: string;
  class?: string;
  tooltip?: string;
};

export type TaskDetailSection = {
  title: string;
  fields: TaskDetailField[];
};

export const TASK_PAGE: PageDefinition<TaskItemDetail> = {
  fields: {
    tasktype: { label: 'Type', hideLabel: true, options: { anal: 'analysis', prod: 'production' } },
    processingtype: { label: 'Processing', hideLabel: true },
    campaign: { label: 'Campaign', link: '/tasks?campaign[eq]={campaign}' },
    reqid: { label: 'Request', link: '/tasks?reqid[eq]={reqid}' },
    workinggroup: { label: 'Group', link: '/tasks?workinggroup[eq]={workinggroup}' },
    username: { label: 'User', link: '/tasks?username[eq]={username}' },
    parent_tid: { label: 'Parent', link: '/task/{parent_tid}', hideWhenEqual: 'jeditaskid' },
    currentpriority: { label: 'Priority', type: 'number', previousKey: 'taskpriority' },
    corecount: { label: 'Cores', type: 'number' },
    attemptnr: { label: 'Attempt', type: 'number' },
    nucleus: { label: 'Nucleus' },
    gshare: { label: 'Global Share', link: '/tasks?gshare[in]={gshare}' },
    modificationtime: { label: 'Updated', type: 'date' },
  },
  defaults: {
    identity: ['tasktype', 'username', 'parent_tid'],
    execution: ['gshare', 'currentpriority', 'corecount', 'attemptnr'],
    blocks: ['timeline', 'alerts', 'jobSummary', 'datasetSummary', 'datasets', 'parameters'],
  },
  variants: {
    prod: {
      identity: ['tasktype', 'processingtype', 'campaign', 'reqid', 'gshare', 'workinggroup', 'username', 'parent_tid'],
      execution: ['currentpriority', 'corecount', 'attemptnr', 'nucleus'],
    },
    anal: {
      identity: ['tasktype', 'username', 'gshare', 'parent_tid'],
      execution: ['gshare', 'currentpriority', 'corecount', 'attemptnr'],
    },
  },
};
