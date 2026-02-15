
export interface DataPoint {
  [key: string]: any;
}

export type DataType = 'numeric' | 'categorical' | 'date';

export interface ColumnMetadata {
  name: string;
  type: DataType;
}

export interface Statistics {
  mean: number;
  median: number;
  min: number;
  max: number;
  stdDev: number;
  count: number;
}

export enum ChartType {
  BAR = 'bar',
  LINE = 'line',
  SCATTER = 'scatter',
  PIE = 'pie',
  AREA = 'area'
}

export interface AnalysisSummary {
  columnStats: Record<string, Statistics>;
  correlations: Array<{ x: string; y: string; value: number }>;
  insight: string;
}
