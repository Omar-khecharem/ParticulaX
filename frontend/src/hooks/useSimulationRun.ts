import { useCallback, useEffect, useRef, useState } from "react";
import type {
  JobProgress,
  SimulationResults,
  SimulationSnapshot,
  SimulationStartRequest,
  SimulationStatus,
  ValidationReport,
} from "../types/api";
import {
  getValidation,
  startSimulation,
  waitForSimulation,
} from "../services/api";
import { useHistory } from "../context/HistoryContext";
import { useToast } from "../context/ToastContext";
import { formatMillis } from "../lib/format";
import { modeShortLabel } from "../lib/modes";

export type RunPhase = "idle" | "running" | "completed" | "error";

const MAX_FRAMES = 32;

function appendFrame(
  frames: SimulationSnapshot[],
  frame: SimulationSnapshot,
): SimulationSnapshot[] {
  const last = frames[frames.length - 1];
  if (last && frame.step <= last.step) {
    return frames;
  }
  return [...frames, frame].slice(-MAX_FRAMES);
}

function frameFromResult(result: SimulationResults): SimulationSnapshot {
  return {
    id: result.id,
    status: result.status,
    mode: result.mode,
    threads: result.threads,
    step: result.config.steps,
    totalSteps: result.config.steps,
    particleCount: result.particleCount,
    particles: result.particles.map((particle) => ({
      index: particle.index,
      x: particle.x,
      y: particle.y,
      vx: particle.vx,
      vy: particle.vy,
    })),
  };
}

interface SimulationRunState {
  phase: RunPhase;
  progress: JobProgress | null;
  status: SimulationStatus | null;
  result: SimulationResults | null;
  validation: ValidationReport | null;
  frames: SimulationSnapshot[];
  error: string | null;
  startedAt: number | null;
  finishedAt: number | null;
}

const initialState: SimulationRunState = {
  phase: "idle",
  progress: null,
  status: null,
  result: null,
  validation: null,
  frames: [],
  error: null,
  startedAt: null,
  finishedAt: null,
};

export function useSimulationRun() {
  const { addSimulation } = useHistory();
  const { push } = useToast();
  const [state, setState] = useState<SimulationRunState>(initialState);
  const controllerRef = useRef<AbortController | null>(null);

  const start = useCallback(
    async (payload: SimulationStartRequest): Promise<SimulationResults | null> => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      setState({
        phase: "running",
        progress: null,
        status: null,
        result: null,
        validation: null,
        frames: [],
        error: null,
        startedAt: Date.now(),
        finishedAt: null,
      });

      try {
        const initial = await startSimulation(payload);
        if (controller.signal.aborted) return null;
        setState((current) => ({ ...current, status: initial, progress: initial.progress }));

        const result = await waitForSimulation(initial.id, {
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
          onSnapshot: (snapshot) => {
            if (controller.signal.aborted) return;
            setState((current) => ({
              ...current,
              frames: appendFrame(current.frames, snapshot),
            }));
          },
        });
        if (controller.signal.aborted) return null;

        const validation = await getValidation(result.id);
        addSimulation(result, validation);
        setState((current) => ({
          ...current,
          phase: "completed",
          result,
          validation,
          status: null,
          error: null,
          finishedAt: Date.now(),
          frames: appendFrame(current.frames, frameFromResult(result)),
          progress: current.progress
            ? { ...current.progress, completed: current.progress.total, percent: 100 }
            : { completed: result.config.steps, total: result.config.steps, percent: 100, unit: "steps" },
        }));
        push({
          tone: "success",
          title: "Simulation terminée",
          description: `${modeShortLabel(result.mode)} · ${formatMillis(result.elapsedMillis)} · T=${result.threads}`,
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
        push({ tone: "error", title: "Simulation échouée", description: message });
        return null;
      }
    },
    [addSimulation, push],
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
            error: "Suivi arrêté. Le job continue de s'exécuter côté serveur.",
          }
        : current,
    );
  }, []);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    setState(initialState);
  }, []);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const latestFrame = state.frames[state.frames.length - 1] ?? null;

  return {
    ...state,
    latestFrame,
    currentStep: latestFrame?.step ?? state.progress?.completed ?? 0,
    isRunning: state.phase === "running",
    start,
    stopTracking,
    reset,
  };
}
