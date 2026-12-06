import { useEffect, useMemo, useState } from "react";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { Badge } from "../../components/Badge";
import { SegmentedControl } from "../../components/Field";
import { cn } from "../../utils/cn";

const THREADS = 3;
const PER_THREAD = 2;
const EXPECTED = THREADS * PER_THREAD;

interface Step {
  thread: number;
  label: string;
  counter: number;
  kind: "read" | "write" | "increment";
  lost?: boolean;
}

const lockedSteps: Step[] = Array.from({ length: EXPECTED }).map((_, index) => ({
  thread: index % THREADS,
  label: `${index} → ${index + 1}`,
  counter: index + 1,
  kind: "increment",
}));

const unlockedSteps: Step[] = [
  { thread: 0, label: "lit 0", counter: 0, kind: "read" },
  { thread: 1, label: "lit 0", counter: 0, kind: "read" },
  { thread: 0, label: "écrit 1", counter: 1, kind: "write" },
  { thread: 1, label: "écrit 1", counter: 1, kind: "write", lost: true },
  { thread: 2, label: "lit 1", counter: 1, kind: "read" },
  { thread: 2, label: "écrit 2", counter: 2, kind: "write" },
  { thread: 0, label: "lit 2", counter: 2, kind: "read" },
  { thread: 0, label: "écrit 3", counter: 3, kind: "write" },
  { thread: 2, label: "lit 3", counter: 3, kind: "read" },
  { thread: 2, label: "écrit 4", counter: 4, kind: "write" },
  { thread: 1, label: "lit 4", counter: 4, kind: "read" },
  { thread: 1, label: "écrit 5", counter: 5, kind: "write" },
];

const threadTones = [
  "border-cyan-400/40 bg-cyan-400/10 text-cyan-200",
  "border-violet-400/40 bg-violet-400/10 text-violet-200",
  "border-sky-400/40 bg-sky-400/10 text-sky-200",
];

export function RaceConditionDemo() {
  const [locked, setLocked] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  const steps = useMemo(() => (locked ? lockedSteps : unlockedSteps), [locked]);

  useEffect(() => {
    if (!playing) return;
    if (stepIndex >= steps.length) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setStepIndex((value) => value + 1), 680);
    return () => window.clearTimeout(timer);
  }, [playing, stepIndex, steps.length]);

  const reset = (nextLocked = locked) => {
    setLocked(nextLocked);
    setStepIndex(0);
    setPlaying(true);
  };

  const completed = stepIndex >= steps.length;
  const visibleSteps = steps.slice(0, stepIndex);
  const counter = visibleSteps.length === 0 ? 0 : visibleSteps[visibleSteps.length - 1].counter;
  const finalCounter = steps[steps.length - 1]?.counter ?? 0;
  const lost = completed && !locked ? Math.max(0, EXPECTED - finalCounter) : 0;

  return (
    <div className="rounded-lg border border-white/[0.08] bg-[#060c16] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          ariaLabel="Mode de synchronisation du compteur"
          value={locked ? "locked" : "unlocked"}
          onChange={(value) => reset(value === "locked")}
          options={[
            { value: "unlocked", label: "Sans verrou" },
            { value: "locked", label: "Avec verrou" },
          ]}
        />
        <Badge tone="amber">Illustration · non mesuré</Badge>
      </div>

      <div className="mt-4 flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.14em] text-slate-500">
            Compteur partagé
          </p>
          <p className="mt-1 font-mono text-4xl font-semibold tabular-nums text-white">{counter}</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-[11px] text-slate-500">attendu {EXPECTED}</p>
          <p
            className={cn(
              "mt-0.5 font-mono text-sm font-medium",
              completed ? (lost > 0 ? "text-rose-300" : "text-emerald-300") : "text-slate-500",
            )}
          >
            {completed ? (lost > 0 ? `${lost} mise(s) à jour perdue(s)` : "aucune perte") : "en cours…"}
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-6 gap-1" aria-hidden>
        {Array.from({ length: EXPECTED }).map((_, index) => (
          <span
            key={index}
            className={cn(
              "h-1.5 rounded-full transition-colors",
              index < counter
                ? locked
                  ? "bg-emerald-400/70"
                  : "bg-cyan-400/70"
                : "bg-white/[0.07]",
            )}
          />
        ))}
      </div>

      <div className="mt-4 space-y-2">
        {Array.from({ length: THREADS }).map((_, thread) => {
          const last = [...visibleSteps].reverse().find((step) => step.thread === thread);
          return (
            <div
              key={thread}
              className="flex items-center gap-3 rounded-md border border-white/[0.05] bg-white/[0.015] px-2.5 py-1.5"
            >
              <span
                className={cn(
                  "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[10px]",
                  threadTones[thread],
                )}
              >
                T{thread + 1}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-400">
                {last ? (
                  <span className={last.lost ? "text-rose-300" : undefined}>
                    {last.kind === "read" ? "read · " : last.kind === "write" ? "write · " : "increment · "}
                    {last.label}
                    {last.lost ? " (écrasement)" : ""}
                  </span>
                ) : locked ? (
                  "en attente du verrou"
                ) : (
                  "prêt"
                )}
              </span>
              {last?.lost ? <Badge tone="rose">perte</Badge> : null}
            </div>
          );
        })}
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
              setStepIndex((value) => Math.min(steps.length, value + 1));
            }}
            aria-label="Avancer d'une étape"
            className="rounded-md border border-white/10 p-1.5 text-slate-300 transition hover:bg-white/5"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => reset()}
            aria-label="Rejouer l'animation"
            className="rounded-md border border-white/10 p-1.5 text-slate-300 transition hover:bg-white/5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
        <p className="font-mono text-[10px] text-slate-500">
          {stepIndex} / {steps.length} opérations
        </p>
      </div>
    </div>
  );
}
