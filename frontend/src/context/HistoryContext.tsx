import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  BenchmarkResults,
  ParticleDto,
  SimulationResults,
  ValidationReport,
} from "../types/api";
import type { BenchmarkRecord, HistoryRecord, SimulationRecord } from "../types/history";

const STORAGE_KEY = "particulax.history.v1";
const MAX_RECORDS = 30;
const MAX_SAMPLE = 450;

function sampleParticles(particles: ParticleDto[]): ParticleDto[] {
  if (particles.length <= MAX_SAMPLE) {
    return particles;
  }
  const stride = particles.length / MAX_SAMPLE;
  const sample: ParticleDto[] = [];
  for (let index = 0; index < MAX_SAMPLE; index += 1) {
    sample.push(particles[Math.floor(index * stride)]);
  }
  return sample;
}

function loadHistory(): HistoryRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (record): record is HistoryRecord =>
        Boolean(record) &&
        typeof record === "object" &&
        ((record as HistoryRecord).kind === "simulation" ||
          (record as HistoryRecord).kind === "benchmark"),
    );
  } catch {
    return [];
  }
}

function persist(records: HistoryRecord[]): void {
  for (let count = records.length; count >= 0; count -= 1) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, count)));
      return;
    } catch {
      // quota exceeded: retry with fewer records
    }
  }
}

interface HistoryContextValue {
  entries: HistoryRecord[];
  latestSimulation: SimulationRecord | null;
  addSimulation: (result: SimulationResults, validation: ValidationReport | null) => SimulationRecord;
  addBenchmark: (result: BenchmarkResults) => BenchmarkRecord;
  remove: (id: string) => void;
  clear: () => void;
}

const HistoryContext = createContext<HistoryContextValue | null>(null);

export function HistoryProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<HistoryRecord[]>(loadHistory);

  useEffect(() => {
    persist(entries);
  }, [entries]);

  const addSimulation = useCallback(
    (result: SimulationResults, validation: ValidationReport | null): SimulationRecord => {
      const record: SimulationRecord = {
        id: result.id,
        kind: "simulation",
        recordedAt: new Date().toISOString(),
        config: result.config,
        validation,
        mode: result.mode,
        threads: result.threads,
        elapsedMillis: result.elapsedMillis,
        particleCount: result.particleCount,
        meetingCount: result.meetingCount,
        statistics: result.statistics,
        particlesSample: sampleParticles(result.particles),
      };
      setEntries((current) => [record, ...current.filter((entry) => entry.id !== record.id)].slice(0, MAX_RECORDS));
      return record;
    },
    [],
  );

  const addBenchmark = useCallback((result: BenchmarkResults): BenchmarkRecord => {
    const record: BenchmarkRecord = {
      id: result.id,
      kind: "benchmark",
      recordedAt: new Date().toISOString(),
      config: result.config,
      validation: result.validation ?? null,
      threads: result.threads,
      modes: result.modes,
      repetitions: result.repetitions,
      runs: result.runs,
    };
    setEntries((current) => [record, ...current.filter((entry) => entry.id !== record.id)].slice(0, MAX_RECORDS));
    return record;
  }, []);

  const remove = useCallback((id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, []);

  const clear = useCallback(() => {
    setEntries([]);
  }, []);

  const latestSimulation = useMemo(
    () => entries.find((entry): entry is SimulationRecord => entry.kind === "simulation") ?? null,
    [entries],
  );

  const value = useMemo<HistoryContextValue>(
    () => ({ entries, latestSimulation, addSimulation, addBenchmark, remove, clear }),
    [entries, latestSimulation, addSimulation, addBenchmark, remove, clear],
  );

  return <HistoryContext.Provider value={value}>{children}</HistoryContext.Provider>;
}

export function useHistory(): HistoryContextValue {
  const context = useContext(HistoryContext);
  if (!context) {
    throw new Error("useHistory must be used within HistoryProvider");
  }
  return context;
}
