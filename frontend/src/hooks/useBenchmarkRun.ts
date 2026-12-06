import { useCallback, useEffect, useRef, useState } from "react";
import type {
  BenchmarkResults,
  BenchmarkStartRequest,
  BenchmarkStatus,
  JobProgress,
} from "../types/api";
import { startBenchmark, waitForBenchmark } from "../services/api";
import { useHistory } from "../context/HistoryContext";
import { useToast } from "../context/ToastContext";

export type BenchmarkPhase = "idle" | "running" | "completed" | "error";

interface BenchmarkRunState {
  phase: BenchmarkPhase;
  progress: JobProgress | null;
  status: BenchmarkStatus | null;
  result: BenchmarkResults | null;
  error: string | null;
  startedAt: number | null;
  finishedAt: number | null;
}

const initialState: BenchmarkRunState = {
  phase: "idle",
  progress: null,
  status: null,
  result: null,
  error: null,
  startedAt: null,
  finishedAt: null,
};

export function useBenchmarkRun() {
  const { addBenchmark } = useHistory();
  const { push } = useToast();
  const [state, setState] = useState<BenchmarkRunState>(initialState);
  const controllerRef = useRef<AbortController | null>(null);

  const start = useCallback(
    async (payload: BenchmarkStartRequest): Promise<BenchmarkResults | null> => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      setState({
        phase: "running",
        progress: null,
        status: null,
        result: null,
        error: null,
        startedAt: Date.now(),
        finishedAt: null,
      });

      try {
        const initial = await startBenchmark(payload);
        if (controller.signal.aborted) return null;
        setState((current) => ({ ...current, status: initial, progress: initial.progress }));

        const result = await waitForBenchmark(initial.id, {
          signal: controller.signal,
          onStatus: (status) => {
            if (controller.signal.aborted) return;
            setState((current) => ({
              ...current,
              status,
              progress: status.progress,
              phase: status.status === "running" ? "running" : current.phase,
            }));
          },
        });
        if (controller.signal.aborted) return null;

        addBenchmark(result);
        setState((current) => ({
          ...current,
          phase: "completed",
          result,
          status: null,
          error: null,
          finishedAt: Date.now(),
          progress: current.progress
            ? { ...current.progress, completed: current.progress.total, percent: 100 }
            : { completed: result.runs.length, total: result.runs.length, percent: 100, unit: "runs" },
        }));
        push({
          tone: "success",
          title: "Benchmark terminé",
          description: `${result.runs.length} runs réels · validation ${result.validation?.allPassed ? "réussie" : "à vérifier"}`,
        });
        return result;
      } catch (error: unknown) {
        if (controller.signal.aborted) return null;
        const message = error instanceof Error ? error.message : "Erreur inconnue";
        setState((current) => ({
          ...current,
          phase: "error",
          status: null,
          error: message,
          finishedAt: Date.now(),
        }));
        push({ tone: "error", title: "Benchmark échoué", description: message });
        return null;
      }
    },
    [addBenchmark, push],
  );

  const stopTracking = useCallback(() => {
    controllerRef.current?.abort();
    setState((current) =>
      current.phase === "running"
        ? {
            ...current,
            phase: "idle",
            status: null,
            progress: null,
            error: "Suivi arrêté. Le benchmark continue côté serveur.",
          }
        : current,
    );
  }, []);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    setState(initialState);
  }, []);

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { ...state, isRunning: state.phase === "running", start, stopTracking, reset };
}
