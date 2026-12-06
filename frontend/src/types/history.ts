import type { BenchmarkRun, SimulationConfig, SimulationMode, SimulationStatistics, ValidationReport } from "./api";
import type { ParticleDto } from "./api";

interface RecordBase {
  id: string;
  recordedAt: string;
  config: SimulationConfig;
  validation: ValidationReport | null;
}

export interface SimulationRecord extends RecordBase {
  kind: "simulation";
  mode: SimulationMode;
  threads: number;
  elapsedMillis: number;
  particleCount: number;
  meetingCount: number;
  statistics: SimulationStatistics;
  particlesSample: ParticleDto[];
}

export interface BenchmarkRecord extends RecordBase {
  kind: "benchmark";
  threads: number[];
  modes: SimulationMode[];
  repetitions?: number;
  runs: BenchmarkRun[];
}

export type HistoryRecord = SimulationRecord | BenchmarkRecord;
