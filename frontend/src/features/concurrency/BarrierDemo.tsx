import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { Badge } from "../../components/Badge";
import { cn } from "../../utils/cn";

export type BarrierKind = "monitor" | "lock";

type WorkerState = "compute" | "waiting" | "crossing" | "update";

const PARTIES = 4;
const CYCLE = 7;

const stateStyles: Record<WorkerState, string> = {
  compute: "border-slate-500/40 bg-slate-500/10 text-slate-300",
  waiting: "border-amber-400/40 bg-amber-400/10 text-amber-200",
  crossing: "border-emerald-400/40 bg-emerald-400/10 text-emerald-200",
  update: "border-cyan-400/40 bg-cyan-400/10 text-cyan-200",
};

const stateLabels: Record<WorkerState, string> = {
  compute: "calcul",
  waiting: "wait",
  crossing: "franchit",
  update: "update",
};

const calls: Record<BarrierKind, Record<WorkerState, string>> = {
  monitor: {
    compute: "computeAccelerations()",
    waiting: "wait()",
    crossing: "notifyAll()",
    update: "updatePositions()",
  },
  lock: {
    compute: "computeAccelerations()",
    waiting: "condition.await()",
    crossing: "condition.signalAll()",
    update: "updatePositions()",
  },
};

function workerState(index: number, cycle: number): WorkerState {
  if (cycle <= 3) {
    return index < cycle ? "waiting" : "compute";
  }
  if (cycle === 4) return "crossing";
  if (cycle === 5) return "update";
  return "compute";
}

function workerPosition(state: WorkerState, cycle: number): number {
  if (state === "compute") return 10 + Math.min(cycle, 3) * 5;
  if (state === "waiting") return 47;
  return 84;
}

export function BarrierDemo({ barrier }: { barrier: BarrierKind }) {
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setTick((value) => value + 1), 720);
    return () => window.clearInterval(timer);
  }, [playing]);

  const cycle = tick % CYCLE;
  const released = cycle >= 4 && cycle <= 5;
  const countAtBarrier = cycle <= 3 ? cycle : PARTIES;
  const generation = Math.floor(tick / CYCLE) + (cycle >= 4 ? 1 : 0);

  return (
    <div className="rounded-lg border border-white/[0.08] bg-[#060c16] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge tone={released ? "emerald" : "amber"} dot>
            {released ? "Barrière franchie" : "Rendez-vous en cours"}
          </Badge>
          <span className="font-mono text-[11px] text-slate-500">
            generation {generation}
          </span>
        </div>
        <span aria-live="polite" className="font-mono text-[11px] text-slate-400">
          {countAtBarrier} / {PARTIES} parties
        </span>
      </div>

      <div className="relative h-[248px] overflow-hidden rounded-md border border-white/[0.06] bg-night-900/40 px-2 py-2">
        <div
          aria-hidden
          className={cn(
            "absolute bottom-2 top-2 left-[55%] border-l border-dashed transition-colors",
            released ? "border-emerald-400/60" : "border-cyan-400/40",
          )}
        />
        <span className="absolute left-[55%] top-1.5 -translate-x-1/2 rounded bg-night-900 px-1.5 font-mono text-[9px] uppercase tracking-wider text-slate-500">
          barrier.await()
        </span>
        <div className="flex h-full flex-col justify-center gap-2.5">
          {Array.from({ length: PARTIES }).map((_, index) => {
            const state = workerState(index, cycle);
            return (
              <div
                key={index}
                className="relative h-9 rounded-md border border-white/[0.05] bg-white/[0.015]"
              >
                <span className="absolute left-2 top-1/2 -translate-y-1/2 font-mono text-[10px] text-slate-500">
                  W{index + 1}
                </span>
                <motion.div
                  animate={{ left: `${workerPosition(state, cycle)}%` }}
                  transition={{ duration: 0.45, ease: "easeInOut" }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
                >
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium",
                      stateStyles[state],
                    )}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                    {stateLabels[state]}
                  </span>
                </motion.div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPlaying((value) => !value)}
            aria-label={playing ? "Mettre l'animation en pause" : "Reprendre l'animation"}
            className="rounded-md border border-white/10 p-1.5 text-slate-300 transition hover:bg-white/5"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setTick((value) => value + 1);
            }}
            aria-label="Avancer d'une étape"
            className="rounded-md border border-white/10 p-1.5 text-slate-300 transition hover:bg-white/5"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setTick(0);
              setPlaying(true);
            }}
            aria-label="Réinitialiser l'animation"
            className="rounded-md border border-white/10 p-1.5 text-slate-300 transition hover:bg-white/5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
        <p className="truncate font-mono text-[10px] text-slate-500">
          {calls[barrier][workerState(0, cycle)]}
        </p>
      </div>
    </div>
  );
}
