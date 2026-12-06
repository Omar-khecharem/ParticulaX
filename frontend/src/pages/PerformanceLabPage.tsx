import { useMemo, useState } from "react";
import {
  Award,
  Gauge,
  Layers,
  Lightbulb,
  Play,
  ShieldCheck,
  Square,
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
import {
  EfficiencyChart,
  ExecutionTimeChart,
  SpeedupChart,
  StrategyComparisonChart,
} from "../features/benchmarks/BenchmarkCharts";
import { BenchmarkRunTable } from "../features/benchmarks/BenchmarkRunTable";
import { ValidationPanel } from "../features/benchmarks/ValidationPanel";
import { summarizeBenchmark } from "../lib/benchmark";
import {
  formatInteger,
  formatMillis,
  formatPercent,
  formatSpeedup,
  formatTiny,
} from "../lib/format";
import { MODE_META, MODE_ORDER, PARALLEL_MODES, modeShortLabel } from "../lib/modes";

const BENCHMARK_THREADS = [1, 2, 4] as const;
const REPETITIONS = 3;
const CONFIGURATION_COUNT = 1 + PARALLEL_MODES.length * BENCHMARK_THREADS.length;
const EXECUTION_COUNT = CONFIGURATION_COUNT * REPETITIONS;

export function PerformanceLabPage() {
  const { settings } = useSettings();
  const defaults = settings.defaults;
  const run = useBenchmarkRun();
  const result = run.result;

  const [particleCount, setParticleCount] = useState(defaults.particleCount);
  const [steps, setSteps] = useState(defaults.steps);
  const [seed, setSeed] = useState(defaults.seed);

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
    if (particleCount < Math.max(...BENCHMARK_THREADS)) {
      return "La matrice impose T=4 : le nombre de particules doit être au moins égal à 4.";
    }
    return null;
  }, [particleCount, steps, seed]);

  const launch = () => {
    if (validationError || run.isRunning) return;
    void run.start({
      particleCount,
      steps,
      seed,
      dt: defaults.dt,
      softeningSquared: defaults.softeningSquared,
      neighborThreshold: defaults.neighborThreshold,
      threads: [...BENCHMARK_THREADS],
      modes: [...PARALLEL_MODES],
      repetitions: REPETITIONS,
    });
  };

  const resetPlan = () => {
    setParticleCount(defaults.particleCount);
    setSteps(defaults.steps);
    setSeed(defaults.seed);
    run.reset();
  };

  const summary = result ? summarizeBenchmark(result.runs) : null;
  const progressPercent = run.progress?.percent ?? 0;
  const repetitions = result?.repetitions ?? REPETITIONS;

  const insights = useMemo(() => {
    if (!result || !summary) return [];
    const items: Array<{ title: string; text: string; tone: "cyan" | "emerald" | "amber" | "neutral" }> = [];
    if (summary.bestTimeRun) {
      const best = summary.bestTimeRun;
      items.push({
        title: "Meilleure configuration mesurée",
        text: `${MODE_META[best.mode].label} à T=${best.threads} — ${formatMillis(best.elapsedMillis)} retenu sur ${repetitions} mesures.`,
        tone: "emerald",
      });
    }
    if (summary.bestSpeedupRun) {
      const best = summary.bestSpeedupRun;
      items.push({
        title: "Accélération face à la référence",
        text: `Speedup calculé maximal : ${formatSpeedup(best.speedup)} pour ${modeShortLabel(best.mode)} à T=${best.threads}. Il est relatif au temps retenu de la référence T=1.`,
        tone: "cyan",
      });
    }
    if (summary.meanEfficiency !== null) {
      items.push({
        title: "Efficacité moyenne (T>1)",
        text: `${formatPercent(summary.meanEfficiency)}. L'écart à la linéarité provient notamment des barrières, de la contention mémoire et de la charge non parallélisable.`,
        tone: summary.meanEfficiency >= 0.6 ? "emerald" : "amber",
      });
    }
    if (summary.bestSpeedupRun && summary.bestSpeedupRun.speedup <= 1) {
      items.push({
        title: "Aucune accélération nette",
        text: `Le meilleur speedup mesuré vaut ${formatSpeedup(summary.bestSpeedupRun.speedup)}. Sur cette configuration, le surcoût de synchronisation domine le gain parallèle.`,
        tone: "amber",
      });
    }
    items.push({
      title: "Contrôle numérique",
      text: result.validation?.allPassed
        ? `Toutes les configurations correspondent à la référence séquentielle : ecartMax = ${formatTiny(result.validation.ecartMax)}.`
        : "La validation signale une différence avec la référence séquentielle : ne pas interpréter les gains sans vérifier l'écart.",
      tone: result.validation?.allPassed ? "neutral" : "amber",
    });
    items.push({
      title: "Portée de la mesure",
      text: `Chaque temps retenu est le meilleur de ${repetitions} exécutions. JIT, charge machine et bruit de mesure peuvent déplacer les valeurs : comparer les ordres de grandeur, pas les écarts infimes.`,
      tone: "neutral",
    });
    return items;
  }, [result, summary, repetitions]);

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Performance Lab"
        title="Temps, speedup et efficacité"
        icon={Gauge}
        description="Protocole fixe sur une même configuration : référence séquentielle T=1 et trois stratégies parallèles à T=1, 2 et 4. Chaque configuration est exécutée trois fois ; seul le meilleur temps est retenu."
        meta={
          <>
            <Badge tone="cyan" dot>
              Mesures réelles
            </Badge>
            <Badge tone="neutral">{CONFIGURATION_COUNT} configurations</Badge>
            <Badge tone="neutral">{EXECUTION_COUNT} exécutions</Badge>
          </>
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={resetPlan}>
              Réinitialiser
            </Button>
            {run.isRunning ? (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Square className="h-3.5 w-3.5" />}
                onClick={run.stopTracking}
              >
                Arrêter le suivi
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Play className="h-3.5 w-3.5" />}
                onClick={launch}
                disabled={Boolean(validationError)}
              >
                Exécuter le benchmark
              </Button>
            )}
          </>
        }
      />

      <Surface className="overflow-hidden">
        <SurfaceHeader
          title="Protocole fixe"
          subtitle="Même configuration physique et même graine pour toutes les exécutions"
          icon={Layers}
          actions={
            <Badge tone={validationError ? "amber" : "neutral"}>
              {validationError ? "À corriger" : `${CONFIGURATION_COUNT} × ${REPETITIONS} mesures`}
            </Badge>
          }
        />
        <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.35fr)]">
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <Field label="Particules" htmlFor="perf-particles">
                <NumberInput
                  id="perf-particles"
                  min={1}
                  value={particleCount}
                  onChange={(event) => setParticleCount(Math.trunc(Number(event.target.value)))}
                  disabled={run.isRunning}
                />
              </Field>
              <Field label="Pas" htmlFor="perf-steps">
                <NumberInput
                  id="perf-steps"
                  min={1}
                  value={steps}
                  onChange={(event) => setSteps(Math.trunc(Number(event.target.value)))}
                  disabled={run.isRunning}
                />
              </Field>
              <Field label="Graine" htmlFor="perf-seed">
                <NumberInput
                  id="perf-seed"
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
            <p className="text-[11px] leading-5 text-slate-500">
              La référence séquentielle T=1 est toujours exécutée en premier. Les trois stratégies
              parallèles sont ensuite mesurées à T=1, T=2 et T=4. Aucun niveau de threads ni
              aucune stratégie ne peut être retiré du protocole.
            </p>
          </div>

          <div className="space-y-3">
            <p className="mono-label">Matrice imposée</p>
            <div className="space-y-1.5">
              {MODE_ORDER.map((mode) => {
                const meta = MODE_META[mode];
                const threads = mode === "sequential" ? [1] : [...BENCHMARK_THREADS];
                return (
                  <div
                    key={mode}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.015] px-3 py-2"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.color }}
                        aria-hidden
                      />
                      <span className="truncate text-xs text-slate-200">{meta.label}</span>
                      {mode === "sequential" ? <Badge tone="neutral">référence</Badge> : null}
                    </span>
                    <span className="flex flex-wrap gap-1">
                      {threads.map((thread) => (
                        <span
                          key={thread}
                          className="rounded border border-white/[0.08] bg-white/[0.02] px-1.5 py-0.5 font-mono text-[10px] text-slate-400"
                        >
                          T={thread}
                        </span>
                      ))}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-3 font-mono text-[11px] text-slate-500">
              <span>{CONFIGURATION_COUNT} configurations</span>
              <span className="text-right">{REPETITIONS} mesures par configuration</span>
              <span className="text-slate-300">= {EXECUTION_COUNT} exécutions</span>
              <span className="text-right text-slate-300">meilleur temps retenu</span>
            </div>
          </div>
        </div>
        {run.isRunning ? (
          <div className="border-t border-white/[0.06] px-4 py-4 sm:px-5">
            <ProgressBar
              value={progressPercent}
              label={`Progression · ${run.progress?.completed ?? 0} / ${run.progress?.total ?? EXECUTION_COUNT} exécutions`}
              hint={
                run.status?.status === "queued"
                  ? "En file d'attente"
                  : `Référence T=1 puis configurations parallèles · meilleur de ${REPETITIONS}`
              }
            />
          </div>
        ) : null}
        {validationError ? (
          <p
            role="alert"
            className="border-t border-amber-400/20 bg-amber-400/[0.05] px-4 py-2.5 text-xs text-amber-200 sm:px-5"
          >
            {validationError}
          </p>
        ) : null}
      </Surface>

      {run.isRunning ? (
        <Surface className="overflow-hidden">
          <SurfaceHeader
            title="Mesures en cours"
            subtitle="Les graphiques apparaîtront à la fin du benchmark"
            icon={Gauge}
          />
          <div className="p-5">
            <ProgressBar
              value={progressPercent}
              label="Exécutions terminées"
              hint={`${run.progress?.completed ?? 0} / ${run.progress?.total ?? EXECUTION_COUNT}`}
            />
          </div>
        </Surface>
      ) : run.phase === "error" && run.error ? (
        <ErrorState title="Le benchmark a échoué" message={run.error} onRetry={validationError ? undefined : launch} />
      ) : result && summary ? (
        <>
          <Surface className="overflow-hidden">
            <div className="grid grid-cols-1 divide-y divide-white/[0.06] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              <div className="px-5 py-4">
                <Metric
                  label="Meilleur temps mesuré"
                  value={summary.bestTimeRun ? formatMillis(summary.bestTimeRun.elapsedMillis) : "—"}
                  hint={
                    summary.bestTimeRun
                      ? `${modeShortLabel(summary.bestTimeRun.mode)} · T=${summary.bestTimeRun.threads}`
                      : undefined
                  }
                  icon={Award}
                  accent="emerald"
                />
              </div>
              <div className="px-5 py-4">
                <Metric
                  label="Meilleur speedup calculé"
                  value={summary.bestSpeedupRun ? formatSpeedup(summary.bestSpeedupRun.speedup) : "—"}
                  hint={
                    summary.bestSpeedupRun
                      ? `${modeShortLabel(summary.bestSpeedupRun.mode)} · T=${summary.bestSpeedupRun.threads}`
                      : undefined
                  }
                  icon={TrendingUp}
                  accent="cyan"
                />
              </div>
              <div className="px-5 py-4">
                <Metric
                  label="Efficacité moyenne calculée"
                  value={summary.meanEfficiency !== null ? formatPercent(summary.meanEfficiency) : "—"}
                  hint="moyenne des configurations T>1"
                  icon={Gauge}
                />
              </div>
              <div className="px-5 py-4">
                <Metric
                  label="Validation"
                  value={result.validation?.allPassed ? "Conforme" : "À vérifier"}
                  hint={`ecartMax = ${formatTiny(result.validation?.ecartMax)}`}
                  icon={ShieldCheck}
                  accent={result.validation?.allPassed ? "emerald" : "amber"}
                />
              </div>
            </div>
          </Surface>

          <div className="grid gap-6 xl:grid-cols-2">
            <StrategyComparisonChart runs={result.runs} />
            <ExecutionTimeChart runs={result.runs} />
            <SpeedupChart runs={result.runs} />
            <EfficiencyChart runs={result.runs} />
          </div>

          <Surface className="overflow-hidden">
            <SurfaceHeader
              title="Matrice mesurée"
              subtitle={`${formatInteger(result.runs.length)} configurations · ${formatInteger(summary.totalMeasurements)} mesures · temps retenu = meilleur de ${repetitions}`}
              icon={Gauge}
              actions={
                <Badge tone="neutral">
                  {formatInteger(result.runs.length)} configs · {formatInteger(summary.totalMeasurements)} mesures
                </Badge>
              }
            />
            <BenchmarkRunTable runs={result.runs} showSamples />
          </Surface>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <Surface className="overflow-hidden">
              <SurfaceHeader
                title="Lecture des résultats"
                subtitle="Dérivée uniquement des mesures affichées"
                icon={Lightbulb}
                actions={<Badge tone="neutral">recalculé</Badge>}
              />
              <ul className="divide-y divide-white/[0.05]">
                {insights.map((insight) => (
                  <li key={insight.title} className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <Badge tone={insight.tone}>{insight.title}</Badge>
                    </div>
                    <p className="mt-1.5 text-xs leading-5 text-slate-400">{insight.text}</p>
                  </li>
                ))}
              </ul>
            </Surface>
            <ValidationPanel validation={result.validation} />
          </div>
        </>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Surface className="overflow-hidden">
            <div className="p-6 sm:p-10">
              <EmptyState
                icon={Gauge}
                title="Aucune mesure disponible"
                description={`Lancez le protocole complet : ${CONFIGURATION_COUNT} configurations et ${EXECUTION_COUNT} exécutions. Les graphiques et conclusions restent vides tant que le moteur n'a pas produit de mesures réelles.`}
                action={
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Play className="h-3.5 w-3.5" />}
                    onClick={launch}
                    disabled={Boolean(validationError)}
                  >
                    Exécuter le benchmark
                  </Button>
                }
              />
            </div>
          </Surface>
          <Surface className="overflow-hidden">
            <SurfaceHeader title="Méthode de calcul" subtitle="Mesuré ou dérivé, sans estimation" icon={Gauge} />
            <div className="space-y-3 p-4 text-xs leading-5 text-slate-400 sm:p-5">
              <dl className="space-y-2 font-mono text-[11px] text-slate-500">
                <div className="flex justify-between gap-3">
                  <dt>Temps</dt>
                  <dd className="text-slate-300">mesuré · minimum sur {REPETITIONS}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Speedup</dt>
                  <dd className="text-slate-300">T(réf) / T(config)</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Efficacité</dt>
                  <dd className="text-slate-300">speedup / threads</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Validation</dt>
                  <dd className="text-slate-300">positions vs référence</dd>
                </div>
              </dl>
              <p className="border-t border-white/[0.06] pt-3 text-[11px] text-slate-500">
                Le speedup et l'efficacité sont calculés à partir des temps retenus. Aucune valeur
                estimée ou simulée n'est affichée.
              </p>
            </div>
          </Surface>
        </div>
      )}
    </div>
  );
}
