import type { SimulationMode } from "../types/api";

export interface ModeMeta {
  id: SimulationMode;
  label: string;
  shortLabel: string;
  family: string;
  description: string;
  technical: string;
  color: string;
}

export const MODE_ORDER: SimulationMode[] = [
  "sequential",
  "simple-parallel",
  "persistent-monitor",
  "persistent-lock",
];

export const MODE_META: Record<SimulationMode, ModeMeta> = {
  sequential: {
    id: "sequential",
    label: "Séquentiel",
    shortLabel: "Séquentiel",
    family: "Référence",
    description:
      "Une seule unité d'exécution parcourt toutes les particules. Sert de base de comparaison pour le speedup.",
    technical: "computeAccelerations(0, n) → updatePositions(0, n)",
    color: "#94a3b8",
  },
  "simple-parallel": {
    id: "simple-parallel",
    label: "Parallèle simple",
    shortLabel: "Parallèle simple",
    family: "Threads éphémères",
    description:
      "Des threads sont créés à chaque pas puis joints avant la mise à jour des positions.",
    technical: "T threads par pas · join() avant updatePositions",
    color: "#38bdf8",
  },
  "persistent-monitor": {
    id: "persistent-monitor",
    label: "Persistants · Monitor",
    shortLabel: "MonitorBarrier",
    family: "Threads persistants",
    description:
      "Workers réutilisés d'un pas à l'autre et synchronisés par une barrière à moniteur (wait/notifyAll).",
    technical: "synchronized · wait() / notifyAll() · génération",
    color: "#a78bfa",
  },
  "persistent-lock": {
    id: "persistent-lock",
    label: "Persistants · Lock",
    shortLabel: "LockBarrier",
    family: "Threads persistants",
    description:
      "Workers persistants synchronisés par un ReentrantLock et une Condition, sans coût de création.",
    technical: "ReentrantLock · Condition.await() / signalAll()",
    color: "#22d3ee",
  },
};

export function modeLabel(mode: string): string {
  return MODE_META[mode as SimulationMode]?.label ?? mode;
}

export function modeShortLabel(mode: string): string {
  return MODE_META[mode as SimulationMode]?.shortLabel ?? mode;
}

export function modeColor(mode: string): string {
  return MODE_META[mode as SimulationMode]?.color ?? "#94a3b8";
}

export function isSequential(mode: SimulationMode): boolean {
  return mode === "sequential";
}

export function isParallel(mode: SimulationMode): boolean {
  return mode !== "sequential";
}

export const PARALLEL_MODES: SimulationMode[] = MODE_ORDER.filter((mode) => mode !== "sequential");
