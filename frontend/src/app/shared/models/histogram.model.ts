export type StackHistogram = {
  mean: number;
  std: number;
  bins: number[];
  series: StackHistogramSeries[];
};

export type StackHistogramSeries = {
  name: string;
  counts: number[];
};
