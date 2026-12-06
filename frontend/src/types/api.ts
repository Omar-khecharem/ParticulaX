export type SimulationMode =
  | "sequential"
  | "simple-parallel"
  | "persistent-monitor"
  | "persistent-lock";

export type JobState = "queued" | "running" | "completed" | "failed" | "cancelled";

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  javaVersion: string;
}

export interface SimulationConfig {
  particleCount: number;
  steps: number;
  seed: number;
  dt: number;
  softeningSquared: number;
  neighborThreshold: number;
}

export interface JobProgress {
  completed: number;
  total: number;
  percent: number;
  unit: string;
}

export interface SimulationStatus {
  id: string;
  status: JobState;
  mode: SimulationMode;
  threads: number;
  config: SimulationConfig;
  progress: JobProgress;
  createdAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  error: string | null;
}

export interface ParticleDto {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
}

export interface SnapshotParticle {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface SimulationSnapshot {
  id: string;
  status: JobState;
  mode: SimulationMode;
  threads: number;
  step: number;
  totalSteps: number;
  particleCount: number;
  particles: SnapshotParticle[];
}

export interface SimulationStatistics {
  meetingRate: number;
  meanX: number;
  meanY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface SimulationResults {
  id: string;
  status: JobState;
  mode: SimulationMode;
  strategy: string;
  threads: number;
  config: SimulationConfig;
  elapsedNanos: number;
  elapsedMillis: number;
  particleCount: number;
  meetingCount: number;
  statistics: SimulationStatistics;
  particles: ParticleDto[];
}

export interface BenchmarkStatus {
  id: string;
  status: JobState;
  config: SimulationConfig;
  threads: number[];
  modes: SimulationMode[];
  repetitions?: number;
  progress: JobProgress;
  createdAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  error: string | null;
}

export interface BenchmarkRun {
  mode: SimulationMode;
  strategy: string;
  threads: number;
  elapsedNanos: number;
  elapsedMillis: number;
  meetingCount: number;
  ecartMax: number;
  speedup: number;
  efficiency: number;
  reference: boolean;
  repetitions?: number;
  sampleElapsedNanos?: number[];
}

export interface ValidationCheck {
  name: string;
  passed: boolean;
  details: string;
}

export interface ValidationReport {
  id: string;
  kind: "simulation" | "benchmark";
  status: JobState;
  config: SimulationConfig;
  checks: ValidationCheck[];
  ecartMax: number | null;
  allPassed: boolean;
  generatedAt: string;
}

export interface BenchmarkResults {
  id: string;
  status: JobState;
  config: SimulationConfig;
  threads: number[];
  modes: SimulationMode[];
  repetitions?: number;
  runs: BenchmarkRun[];
  validation: ValidationReport;
}

export interface SimulationStartRequest extends SimulationConfig {
  mode: SimulationMode;
  threads: number;
}

export interface BenchmarkStartRequest extends SimulationConfig {
  threads: number[];
  modes: SimulationMode[];
  repetitions?: number;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
  };
}
