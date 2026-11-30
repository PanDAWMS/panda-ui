export type JobErrorCategory = {
  id: number;
  name: string;
  color?: string;
};

/** Failed jobs of one error category */
export type JobErrorCategorySummary = Pick<JobErrorCategory, 'id' | 'name'> & {
  description: string;
  /** number of failed jobs in the category */
  count: number;
  /** percentage of finished + failed run jobs */
  pct: number;
  /** sites with the most failed jobs of this category */
  sites: JobErrorSite[];
  /** most frequent error code combinations */
  codes: JobErrorCodeSummary[];
};

export type JobErrorSite = {
  name: string;
  count: number;
};

export type JobErrorCodeSummary = {
  /** component:code combination of a job, e.g. "pilot:1099" or "pilot:1099,executor:65"; empty if no code */
  code: string;
  count: number;
  /** up to 3 pandaids of jobs with this error */
  examples: number[];
  /** per component:code */
  details: JobErrorDetail[];
};

export type JobErrorDetail = {
  /** component:code, e.g. "pilot:1099" */
  code: string;
  /** known diagnostics of the code, otherwise the diagnostic message of the first example job */
  diagnostics: string;
  /** longer description of the code, empty if unknown */
  description: string;
};
