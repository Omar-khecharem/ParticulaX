import { useMemo, useState } from "react";
import {
  Check,
  GitCompareArrows,
  Gauge,
  Play,
  ShieldCheck,
  Square,
  Timer,
  TrendingUp,
} from "lucide-react";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Field, NumberInput } from "../components/Field";
import { Metric } from "../components/Metric";
import { PageHeader } from "../components/PageHeader";
import { ProgressBar } from "../components/ProgressBar";
import { EmptyState, ErrorState } from "../components/States";
import { Surface, SurfaceHeader } from "../components/Surface";
import { useSettings } from "../context/SettingsContext";
import { useBenchmarkRun } from "../hooks/useBenchmarkRun";
import { BenchmarkRunTable } from "../features/benchmarks/BenchmarkRunTable";
import { ValidationPanel } from "../features/benchmarks/ValidationPanel";
import { findRun, summarizeBenchmark } from "../lib/benchmark";
import {
  formatInteger,
  formatMillis,
  formatSpeedup,
} from "../lib/format";
import { MODE_META, MODE_ORDER, PARALLEL_MODES, modeShortLabel } from "../lib/modes";
import type { SimulationMode } from "../types/api";
import { cn } from "../utils/cn";

const THREAD_OPTIONS = [1, 2, 4];

export function ExperimentsPage() {
  const { settings } = useSettings();
  const defaults = settings.defaults;
  const run = useBenchmarkRun();
  const result = run.result;

  const [particleCount, setParticleCount] = useState(defaults.particleCount);
  const [steps, setSteps] = useState(defaults.steps);
  const [seed, setSeed] = useState(defaults.seed);
  const [selectedModes, setSelectedModes] = useState<SimulationMode[]>([...PARALLEL_MODES]);
  const [selectedThreads, setSelectedThreads] = useState<number[]>([...THREAD_OPTIONS]);

  const toggleMode = (mode: SimulationMode) => {
    setSelectedModes((current) =>
      current.includes(mode)
        ? current.length > 1
          ? current.filter((item) => item !== mode)
          : current
        : [...current, mode],
    );
  };

  const toggleThread = (thread: number) => {
    setSelectedThreads((current) =>
      current.includes(thread)
        ? current.length > 1
          ? current.filter((item) => item !== thread)
          : current
        : [...current, thread].sort((a, b) => a - b),
    );
  };

  const estimatedRuns = 1 + selectedModes.length * selectedThreads.length;

  const validationError = useMemo(() => {
    if (!Number.isFinite(particleCount) || particleCount < 1) {
      return "Le nombre de particules doit être supérieur à 0.";
    }
    if (!Number.isFinite(steps) || steps < 1) {
      return "Le nombre de pas doit être supérieur à 0.";
    }
    if (!Number.isFinite(seed)) {
      return "La graine doit être un entier.";
    }
    if (selectedModes.length === 0) {
      return "Sélectionnez au moins une stratégie parallèle.";
    }
    if (selectedThreads.length === 0) {
      return "Sélectionnez au moins un niveau de threads.";
    }
    if (Math.max(...selectedThreads) > particleCount) {
      return "Chaque niveau de threads doit rester inférieur ou égal au nombre de particules.";
    }
    return null;
  }, [particleCount, steps, seed, selectedModes.length, selectedThreads]);

  const launch = () => {
    if (validationError || run.isRunning) return;
    void run.start({
      particleCount,
      steps,
      seed,
      dt: defaults.dt,
      softeningSquared: defaults.softeningSquared,
      neighborThreshold: defaults.neighborThreshold,
      threads: [...selectedThreads].sort((a, b) => a - b),
      modes: [...selectedModes],
    });
  };

  const resetPlan = () => {
    setParticleCount(defaults.particleCount);
    setSteps(defaults.steps);
    setSeed(defaults.seed);
    setSelectedModes([...PARALLEL_MODES]);
    setSelectedThreads([...THREAD_OPTIONS]);
    run.reset();
  };

  const summary = result ? summarizeBenchmark(result.runs) : null;
  const focusThreads = result
    ? Math.max(...result.threads)
    : Math.max(...selectedThreads);
  const progressPercent = run.progress?.percent ?? 0;

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Expériences"
        title="Comparaison des stratégies"
        icon={GitCompareArrows}
        description="Exécutez une matrice réelle de runs sur une même configuration : la référence séquentielle est toujours calculée en premier, puis chaque stratégie parallèle pour chaque niveau de threads."
        meta={
          <>
            <Badge tone="cyan" dot>
              Référence séquentielle incluse
            </Badge>
            <Badge tone="neutral">{estimatedRuns} runs prévus</Badge>
            <Badge tone="neutral">Validation automatique</Badge>
          </>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={resetPlan}
          >
            Réinitialiser le plan
          </Button>
        }
      />

      <Surface className="overflow-hidden">
        <SurfaceHeader
          title="Plan d'expérience"
          subtitle="Configuration commune à tous les runs"
          icon={GitCompareArrows}
          actions={
            <Badge tone={validationError ? "amber" : "cyan"}>
              {validationError ? "À corriger" : `${estimatedRuns} runs`}
            </Badge>
          }
        />
        <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <Field label="Particules" htmlFor="exp-particles">
                <NumberInput
                  id="exp-particles"
                  min={1}
                  value={particleCount}
                  onChange={(event) => setParticleCount(Math.trunc(Number(event.target.value)))}
                  disabled={run.isRunning}
                />
              </Field>
              <Field label="Pas" htmlFor="exp-steps">
                <NumberInput
                  id="exp-steps"
                  min={1}
                  value={steps}
                  onChange={(event) => setSteps(Math.trunc(Number(event.target.value)))}
                  disabled={run.isRunning}
                />
              </Field>
              <Field label="Graine" htmlFor="exp-seed">
                <NumberInput
                  id="exp-seed"
                  step={1}
                  value={seed}
                  onChange={(event) => setSeed(Math.trunc(Number(event.target.value)))}
                  disabled={run.isRunning}
                />
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.015] px-3 py-2 font-mono text-[11px] text-slate-500">
              <span className="text-slate-400">Constantes</span>
              <span>DT {defaults.dt}</span>
              <span className="text-slate-700">/</span>
              <span>EPS2 {defaults.softeningSquared}</span>
              <span className="text-slate-700">/</span>
              <span>SEUIL {defaults.neighborThreshold}</span>
            </div>
            <div>
              <p className="mono-label mb-2">Niveaux de threads</p>
              <div className="flex flex-wrap gap-1.5">
                {THREAD_OPTIONS.map((thread) => {
                  const active = selectedThreads.includes(thread);
                  const locked = active && selectedThreads.length === 1;
                  return (
                    <button
                      key={thread}
                      type="button"
                      aria-pressed={active}
                      aria-label={`${active ? "Retirer" : "Ajouter"} T=${thread}`}
                      onClick={() => toggleThread(thread)}
                      disabled={run.isRunning || locked}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-50",
                        active
                          ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-200"
                          : "border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200",
                      )}
                    >
                      T={thread}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Le benchmark ajoute automatiquement la référence T=1.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <p className="mono-label mb-2">Stratégies parallèles</p>
              <div className="space-y-1.5">
                {PARALLEL_MODES.map((mode) => {
                  const meta = MODE_META[mode];
                  const active = selectedModes.includes(mode);
                  const locked = active && selectedModes.length === 1;
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="checkbox"
                      aria-checked={active}
                      onClick={() => toggleMode(mode)}
                      disabled={run.isRunning || locked}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition disabled:opacity-60",
                        active
                          ? "border-white/15 bg-white/[0.04]"
                          : "border-white/[0.06] bg-white/[0.015] hover:border-white/10",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                          active ? "border-cyan-400 bg-cyan-400 text-night-950" : "border-slate-600",
                        )}
                        aria-hidden
                      >
                        {active ? <Check className="h-3 w-3" /> : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-slate-200">{meta.shortLabel}</span>
                        <span className="block truncate text-[11px] text-slate-500">{meta.family}</span>
                      </span>
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.color }}
                        aria-hidden
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {validationError ? (
              <p role="alert" className="rounded-md border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-xs text-amber-200">
                {validationError}
              </p>
            ) : null}

            {run.isRunning ? (
              <div className="space-y-3">
                <ProgressBar
                  value={progressPercent}
                  label={`Runs · ${run.progress?.completed ?? 0} / ${run.progress?.total ?? estimatedRuns}`}
                  hint={run.status?.status === "queued" ? "Benchmark en file d'attente" : "Exécution séquentielle puis parallèle"}
                />
                <Button
                  variant="secondary"
                  fullWidth
                  leftIcon={<Square className="h-3.5 w-3.5" />}
                  onClick={run.stopTracking}
                >
                  Arrêter le suivi
                </Button>
              </div>
            ) : (
              <Button
                variant="primary"
                size="lg"
                fullWidth
                disabled={Boolean(validationError)}
                leftIcon={<Play className="h-4 w-4" />}
                onClick={launch}
              >
                Lancer la comparaison
              </Button>
            )}
          </div>
        </div>
      </Surface>

      {run.isRunning ? (
        <Surface className="overflow-hidden">
          <SurfaceHeader title="Exécution en cours" subtitle="Comparaison des stratégies" icon={GitCompareArrows} />
          <div className="p-5">
            <ProgressBar
              value={progressPercent}
              label="Progression du benchmark"
              hint={`${run.progress?.completed ?? 0} run(s) terminé(s) sur ${run.progress?.total ?? estimatedRuns}`}
            />
          </div>
        </Surface>
      ) : run.phase === "error" && run.error ? (
        <ErrorState title="Le benchmark a échoué" message={run.error} onRetry={validationError ? undefined : launch} />
      ) : result ? (
        <>
          {summary ? (
            <Surface className="overflow-hidden">
              <div className="grid grid-cols-1 divide-y divide-white/[0.06] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                <div className="px-5 py-4">
                  <Metric
                    label="Runs mesurés"
                    value={formatInteger(summary.totalRuns)}
                    hint={`${summary.parallelRuns} runs parallèles + référence`}
                    accent="cyan"
                  />
                </div>
                <div className="px-5 py-4">
                  <Metric
                    label="Meilleur speedup"
                    value={summary.bestSpeedupRun ? formatSpeedup(summary.bestSpeedupRun.speedup) : "—"}
                    hint={summary.bestSpeedupRun ? `${modeShortLabel(summary.bestSpeedupRun.mode)} · T=${summary.bestSpeedupRun.threads}` : undefined}
                    icon={TrendingUp}
                    accent="emerald"
                  />
                </div>
                <div className="px-5 py-4">
                  <Metric
                    label="Temps le plus bas"
                    value={summary.bestTimeRun ? formatMillis(summary.bestTimeRun.elapsedMillis) : "—"}
                    hint={summary.bestTimeRun ? `${modeShortLabel(summary.bestTimeRun.mode)} · T=${summary.bestTimeRun.threads}` : undefined}
                    icon={Timer}
                  />
                </div>
                <div className="px-5 py-4">
                  <Metric
                    label="Validation"
                    value={result.validation?.allPassed ? "Conforme" : "À vérifier"}
                    hint={`Écart max ${result.validation?.ecartMax ?? "—"}`}
                    icon={ShieldCheck}
                    accent={result.validation?.allPassed ? "emerald" : "amber"}
                  />
                </div>
              </div>
            </Surface>
          ) : null}

          <Surface className="overflow-hidden">
            <SurfaceHeader
              title="Piste des stratégies"
              subtitle={`Comparaison au niveau T=${focusThreads} · référence séquentielle incluse`}
              icon={GitCompareArrows}
              actions={<Badge tone="neutral">ecartMax attendu = 0</Badge>}
            />
            <div className="divide-y divide-white/[0.05]">
              {MODE_ORDER.map((mode, index) => {
                const meta = MODE_META[mode];
                const targetThread = mode === "sequential" ? 1 : focusThreads;
                const laneRun = findRun(result.runs, mode, targetThread);
                return (
                  <div
                    key={mode}
                    className="grid grid-cols-1 gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.3fr)_auto] sm:items-center sm:px-5"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.03] font-mono text-[11px]"
                        style={{ color: meta.color }}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100">{meta.label}</p>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                          {meta.technical}
                        </p>
                        <Badge tone="neutral" className="mt-1.5">
                          {meta.family}
                        </Badge>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 sm:border-l sm:border-white/[0.06] sm:pl-4">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.12em] text-slate-500">Temps</p>
                        <p className="mt-0.5 font-mono text-sm tabular-nums text-slate-200">
                          {laneRun ? formatMillis(laneRun.elapsedMillis) : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.12em] text-slate-500">Speedup</p>
                        <p className="mt-0.5 font-mono text-sm tabular-nums text-slate-200">
                          {laneRun ? formatSpeedup(laneRun.speedup) : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.12em] text-slate-500">Efficacité</p>
                        <p className="mt-0.5 font-mono text-sm tabular-nums text-slate-200">
                          {laneRun ? `${formatInteger(laneRun.efficiency * 100)} %` : "—"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      {laneRun ? (
                        <Badge tone={laneRun.ecartMax === 0 ? "emerald" : "amber"}>
                          {laneRun.ecartMax === 0 ? "exact" : "écart détecté"}
                        </Badge>
                      ) : (
                        <Badge tone="neutral">non exécuté</Badge>
                      )}
                      <Badge tone="neutral">T={targetThread}</Badge>
                      {laneRun?.reference ? <Badge tone="cyan">référence</Badge> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </Surface>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Surface className="overflow-hidden">
              <SurfaceHeader
                title="Matrice des runs"
                subtitle="Toutes les mesures réellement exécutées"
                icon={Gauge}
                actions={<Badge tone="neutral">{result.runs.length} runs</Badge>}
              />
              <BenchmarkRunTable runs={result.runs} />
            </Surface>
            <ValidationPanel validation={result.validation} />
          </div>
        </>
      ) : (
        <Surface className="overflow-hidden">
          <div className="p-6 sm:p-10">
            <EmptyState
              icon={GitCompareArrows}
              title="Aucune comparaison exécutée"
              description="Choisissez les stratégies et les niveaux de threads, puis lancez la comparaison. Chaque stratégie sera mesurée sur exactement la même configuration et vérifiée contre la référence séquentielle."
              action={
                <Button variant="primary" size="sm" leftIcon={<Play className="h-3.5 w-3.5" />} onClick={launch} disabled={Boolean(validationError)}>
                  Lancer la comparaison
                </Button>
              }
            />
          </div>
        </Surface>
      )}
    </div>
  );
}
