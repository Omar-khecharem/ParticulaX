import type { BenchmarkRun } from "../types/api";

export interface BenchmarkSummary {
  totalRuns: number;
  parallelRuns: number;
  totalMeasurements: number;
  threads: number[];
  bestSpeedupRun: BenchmarkRun | null;
  bestTimeRun: BenchmarkRun | null;
  bestParallelRun: BenchmarkRun | null;
  meanEfficiency: number | null;
  meanSpeedup: number | null;
}

export function sampleMillis(run: BenchmarkRun): number[] {
  return (run.sampleElapsedNanos ?? []).map((nanos) => nanos / 1_000_000);
}

export function summarizeBenchmark(runs: BenchmarkRun[]): BenchmarkSummary {
  const threads = Array.from(new Set(runs.map((run) => run.threads))).sort((a, b) => a - b);
  if (runs.length === 0) {
    return {
      totalRuns: 0,
      parallelRuns: 0,
      totalMeasurements: 0,
      threads,
      bestSpeedupRun: null,
      bestTimeRun: null,
      bestParallelRun: null,
      meanEfficiency: null,
      meanSpeedup: null,
    };
  }
  const parallel = runs.filter((run) => !run.reference && run.threads > 1);
  const nonReference = runs.filter((run) => !run.reference);
  let bestSpeedupRun = runs[0];
  let bestTimeRun = runs[0];
  let bestParallelRun = nonReference[0] ?? null;
  for (const run of runs) {
    if (run.speedup > bestSpeedupRun.speedup) bestSpeedupRun = run;
    if (run.elapsedMillis < bestTimeRun.elapsedMillis) bestTimeRun = run;
  }
  for (const run of nonReference) {
    if (bestParallelRun === null || run.elapsedMillis < bestParallelRun.elapsedMillis) {
      bestParallelRun = run;
    }
  }
  const average = (values: number[]) =>
    values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
  return {
    totalRuns: runs.length,
    parallelRuns: parallel.length,
    totalMeasurements: runs.reduce(
      (sum, run) => sum + (run.sampleElapsedNanos?.length ?? run.repetitions ?? 1),
      0,
    ),
    threads,
    bestSpeedupRun,
    bestTimeRun,
    bestParallelRun,
    meanEfficiency: average(parallel.map((run) => run.efficiency)),
    meanSpeedup: average(parallel.map((run) => run.speedup)),
  };
}

export function findRun(
  runs: BenchmarkRun[],
  mode: string,
  threads: number,
): BenchmarkRun | undefined {
  return runs.find((run) => run.mode === mode && run.threads === threads);
}

export function maxThreads(runs: BenchmarkRun[]): number {
  return runs.reduce((max, run) => Math.max(max, run.threads), 1);
}
