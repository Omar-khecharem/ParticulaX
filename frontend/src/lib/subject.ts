import type { SimulationMode } from "../types/api";

export interface DefaultConfig {
  mode: SimulationMode;
  threads: number;
  particleCount: number;
  steps: number;
  seed: number;
  dt: number;
  softeningSquared: number;
  neighborThreshold: number;
}

export const SUBJECT_CONFIG: DefaultConfig = {
  mode: "persistent-lock",
  threads: 4,
  particleCount: 2000,
  steps: 100,
  seed: 42,
  dt: 0.01,
  softeningSquared: 0.01,
  neighborThreshold: 0.5,
};
