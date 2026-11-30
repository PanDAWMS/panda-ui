import { JobErrorCategorySummary } from '../job/job-error-category.model';
import { JobCategoryStates, JobResources, JobScoutType } from '../job/job.model';

export const JOB_SUMMARY_MODES = ['drop', 'nodrop'] as const;
export type JobSummaryMode = (typeof JOB_SUMMARY_MODES)[number];

export type TaskJobSummary = {
  jeditaskid: number;
  mode: JobSummaryMode;
  generated_at: string;
  njobs: JobSummaryCounts;
  states: JobCategoryStates[];
  resources: JobResources;
  errors: JobErrorCategorySummary[];
  scouts: Partial<Record<JobScoutType, number[]>>;
};

export type JobSummaryCounts = {
  total: number;
  dropped: number;
  duplicates: number;
};
