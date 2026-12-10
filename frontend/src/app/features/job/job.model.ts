import { StackHistogram } from '../../shared/models/histogram.model';
import { StatusCount } from '../../shared/models/status.model';

export interface Job {
  pandaid: number;
  jedi_task_id: number;
  jobstatus: string | null;
  computingsite: string | null;
  produsername: string | null;

  // timestamps
  creationtime: string;
  starttime: string | null;
  endtime: string | null;
  statechangetime: string | null;
}

export const JOB_STATES = [
  'pending',
  'defined',
  'waiting',
  'assigned',
  'throttled',
  'activated',
  'sent',
  'starting',
  'running',
  'holding',
  'transferring',
  'merging',
  'subfinished',
  'finished',
  'failed',
  'cancelled',
  'closed',
] as const;
export type JobState = (typeof JOB_STATES)[number];

export const JOB_CATEGORIES = ['build', 'run', 'merge'] as const;
export type JobCategory = (typeof JOB_CATEGORIES)[number];
export type JobCategoryOrAll = JobCategory | 'all';

export const JOB_SCOUT_TYPES = ['cpuTime', 'walltime', 'ramCount', 'ioIntensity', 'outDiskCount'] as const;
export type JobScoutType = (typeof JOB_SCOUT_TYPES)[number];

export type JobCategoryStates = {
  category: JobCategory;
  counts: Record<string, number>;
};

export type JobStatesRow = {
  category: JobCategory;
  total: number;
  counts: StatusCount[];
};

export type JobResources = {
  totals: JobResourceTotals[];
  plots: JobResourcePlot[];
};

/** Resource usage summed per category and job status, for finished and failed jobs */
export type JobResourceTotals = {
  category: JobCategory;
  jobstatus: 'finished' | 'failed';
  njobs: number;
  walltime_core_s: number;
  cputime_s: number;
  hs06s: number;
  nevents: number;
};

export type JobResourcePlot = JobStackHistogramPlot | JobPiePlot;

type JobResourcePlotBase = {
  name: string;
  metric: string;
  jobstatus: 'finished' | 'failed';
  title: string;
  unit: string;
  group_by: 'computingsite' | 'cpuconsumptionunit';
};

export type JobStackHistogramPlot = JobResourcePlotBase & {
  type: 'stack_bar';
  data: Partial<Record<JobCategoryOrAll, StackHistogram>>;
};

export type JobPiePlot = JobResourcePlotBase & {
  type: 'pie';
  /** value per group (e.g. events per site), biggest first */
  data: Partial<Record<JobCategoryOrAll, Record<string, number>>>;
};
