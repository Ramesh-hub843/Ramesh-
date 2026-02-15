
import { DataPoint, Statistics, ColumnMetadata } from '../types';

export function calculateStatistics(data: DataPoint[], column: string): Statistics {
  const values = data
    .map(d => parseFloat(d[column]))
    .filter(v => !isNaN(v))
    .sort((a, b) => a - b);

  const count = values.length;
  if (count === 0) return { mean: 0, median: 0, min: 0, max: 0, stdDev: 0, count: 0 };

  const sum = values.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;
  
  const median = count % 2 === 0 
    ? (values[count / 2 - 1] + values[count / 2]) / 2 
    : values[Math.floor(count / 2)];

  const min = values[0];
  const max = values[count - 1];

  const variance = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / count;
  const stdDev = Math.sqrt(variance);

  return { mean, median, min, max, stdDev, count };
}

export function calculateCorrelation(data: DataPoint[], xCol: string, yCol: string): number {
  const pairs = data
    .map(d => ({ x: parseFloat(d[xCol]), y: parseFloat(d[yCol]) }))
    .filter(p => !isNaN(p.x) && !isNaN(p.y));

  const n = pairs.length;
  if (n < 2) return 0;

  const sumX = pairs.reduce((a, b) => a + b.x, 0);
  const sumY = pairs.reduce((a, b) => a + b.y, 0);
  const sumXY = pairs.reduce((a, b) => a + b.x * b.y, 0);
  const sumX2 = pairs.reduce((a, b) => a + b.x * b.x, 0);
  const sumY2 = pairs.reduce((a, b) => a + b.y * b.y, 0);

  const numerator = (n * sumXY) - (sumX * sumY);
  const denominator = Math.sqrt(((n * sumX2) - (sumX * sumX)) * ((n * sumY2) - (sumY * sumY)));

  if (denominator === 0) return 0;
  return numerator / denominator;
}

export function performRegression(data: DataPoint[], xCol: string, yCol: string) {
  const pairs = data
    .map(d => ({ x: parseFloat(d[xCol]), y: parseFloat(d[yCol]) }))
    .filter(p => !isNaN(p.x) && !isNaN(p.y));

  const n = pairs.length;
  if (n < 2) return null;

  const xMean = pairs.reduce((a, b) => a + b.x, 0) / n;
  const yMean = pairs.reduce((a, b) => a + b.y, 0) / n;

  let num = 0;
  let den = 0;
  for (const p of pairs) {
    num += (p.x - xMean) * (p.y - yMean);
    den += (p.x - xMean) ** 2;
  }

  const slope = num / den;
  const intercept = yMean - slope * xMean;

  return { slope, intercept, rSquared: Math.pow(calculateCorrelation(data, xCol, yCol), 2) };
}
