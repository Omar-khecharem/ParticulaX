import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  XCircle,
} from "lucide-react";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { DataGrid } from "../components/DataDisplay";
import { Field, NumberInput } from "../components/Field";
import { Metric } from "../components/Metric";
import { PageHeader } from "../components/PageHeader";
import { ProgressBar } from "../components/ProgressBar";
import { EmptyState, ErrorState } from "../components/States";
import { Surface, SurfaceHeader } from "../components/Surface";
import { useSettings } from "../context/SettingsContext";
import { useSimulationRun } from "../hooks/useSimulationRun";
import { SimulationCanvas } from "../features/simulation/SimulationCanvas";
import { formatInteger, formatMillis, formatTiny } from "../lib/format";
import { MODE_META, MODE_ORDER, modeShortLabel } from "../lib/modes";
import type { SimulationMode } from "../types/api";
import { cn } from "../utils/cn";

interface FormState {
  mode: SimulationMode;
  threads: number;
  particleCount: number;
  steps: number;
  seed: number;
  dt: number;
  softeningSquared: number;
  neighborThreshold: number;
}

function validate(form: FormState): string | null {
  if (!Number.isFinite(form.particleCount) || form.particleCount < 1) {
    return "Le nombre de particules doit être supérieur à 0.";
  }
  if (!Number.isFinite(form.steps) || form.steps < 1) {
    return "Le nombre de pas doit être supérieur à 0.";
  }
  if (!Number.isFinite(form.seed)) {
    return "La graine doit être un entier.";
  }
  const threads = form.mode === "sequential" ? 1 : form.threads;
  if (!Number.isFinite(threads) || threads < 1 || threads > form.particleCount) {
    return `Le nombre de threads doit être compris entre 1 et ${formatInteger(form.particleCount)}.`;
  }
  if (!Number.isFinite(form.dt) || form.dt <= 0) {
    return "DT doit être fini et strictement positif.";
  }
  if (!Number.isFinite(form.softeningSquared) || form.softeningSquared <= 0) {
    return "EPS2 doit être fini et strictement positif.";
  }
  if (!Number.isFinite(form.neighborThreshold) || form.neighborThreshold <= 0) {
    return "Le seuil de voisinage doit être fini et strictement positif.";
  }
  return null;
}

const statusTone = {
  idle: "neutral",
  running: "cyan",
  completed: "emerald",
  error: "rose",
} as const;

const statusLabel = {
  idle: "Prêt",
  running: "En cours",
  completed: "Terminé",
  error: "Erreur",
} as const;

function LiveStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[9px] uppercase tracking-[0.14em] text-slate-600">{label}</p>
      <p className="mt-1 truncate font-mono text-[11px] tabular-nums text-slate-200">{value}</p>
    </div>
  );
}

export function LiveSimulationPage() {
  const { settings } = useSettings();
  const defaults = settings.defaults;
  const run = useSimulationRun();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [form, setForm] = useState<FormState>({
    mode: defaults.mode,
    threads: defaults.threads,
    particleCount: defaults.particleCount,
    steps: defaults.steps,
    seed: defaults.seed,
    dt: defaults.dt,
    softeningSquared: defaults.softeningSquared,
    neighborThreshold: defaults.neighborThreshold,
  });

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => {
      if (key === "mode") {
        const mode = value as SimulationMode;
        return { ...current, mode, threads: mode === "sequential" ? 1 : current.threads };
      }
      return { ...current, [key]: value };
    });
  };

  const validationError = useMemo(() => validate(form), [form]);
  const isSequentialMode = form.mode === "sequential";
  const percent = run.progress?.percent ?? 0;
  const result = run.result;

  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    if (!run.isRunning) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [run.isRunning]);

  const liveFrame = run.latestFrame;
  const displayParticles =
    run.phase === "running" || run.phase === "completed"
      ? liveFrame?.particles ?? result?.particles ?? []
      : [];
  const displayMode = result?.mode ?? liveFrame?.mode ?? run.status?.mode ?? form.mode;
  const displayThreads =
    result?.threads ??
    liveFrame?.threads ??
    run.status?.threads ??
    (isSequentialMode ? 1 : form.threads);
  const displayParticleCount = result?.particleCount ?? liveFrame?.particleCount ?? form.particleCount;
  const totalSteps = liveFrame?.totalSteps ?? result?.config.steps ?? run.progress?.total ?? form.steps;
  const elapsedMs = run.startedAt ? Math.max(0, (run.finishedAt ?? nowTick) - run.startedAt) : 0;
  const trails = useMemo(() => run.frames.map((frame) => frame.particles), [run.frames]);
  const statusText = run.status?.status === "queued" ? "En file" : statusLabel[run.phase];
  const statusBadgeTone = run.status?.status === "queued" ? "neutral" : statusTone[run.phase];

  const launch = () => {
    if (validationError || run.isRunning) return;
    void run.start({
      mode: form.mode,
      threads: isSequentialMode ? 1 : form.threads,
      particleCount: form.particleCount,
      steps: form.steps,
      seed: form.seed,
      dt: form.dt,
      softeningSquared: form.softeningSquared,
      neighborThreshold: form.neighborThreshold,
    });
  };

  const resetForm = () => {
    setForm({
      mode: defaults.mode,
      threads: defaults.threads,
      particleCount: defaults.particleCount,
      steps: defaults.steps,
      seed: defaults.seed,
      dt: defaults.dt,
      softeningSquared: defaults.softeningSquared,
      neighborThreshold: defaults.neighborThreshold,
    });
    run.reset();
  };

  const ringRadius = 54;
  const ringCircumference = 2 * Math.PI * ringRadius;

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Live simulation"
        title="Simulation de particules"
        icon={FlaskConical}
        description="Configurez un job réel, suivez chaque snapshot du moteur Java et explorez positions et trajectoires sans recalcul côté navigateur."
        meta={
          <>
            <Badge tone="cyan" dot>
              Calcul asynchrone
            </Badge>
            <Badge tone="neutral">Physique côté Java</Badge>
            <Badge tone="neutral">{formatInteger(form.particleCount)} particules</Badge>
          </>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={resetForm}
          >
            Réinitialiser
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(340px,400px)_minmax(0,1fr)]">
        <Surface className="h-fit overflow-hidden">
          <SurfaceHeader
            title="Configuration"
            subtitle="Paramètres du job"
            icon={SlidersHorizontal}
            actions={<Badge tone="neutral">T = {isSequentialMode ? 1 : form.threads}</Badge>}
          />
          <div className="space-y-4 p-4 sm:p-5">
            <div>
              <p className="mono-label mb-2">Mode d'exécution</p>
              <div role="radiogroup" aria-label="Mode d'exécution" className="grid gap-1.5">
                {MODE_ORDER.map((mode) => {
                  const meta = MODE_META[mode];
                  const active = form.mode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => update("mode", mode)}
                      disabled={run.isRunning}
                      className={cn(
                        "flex items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors disabled:opacity-60",
                        active
                          ? "border-cyan-400/35 bg-cyan-400/[0.07]"
                          : "border-white/[0.07] bg-white/[0.015] hover:border-white/15 hover:bg-white/[0.03]",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2",
                          active ? "border-cyan-300" : "border-slate-600",
                        )}
                        aria-hidden
                      >
                        {active ? <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" /> : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm text-slate-200">{meta.label}</span>
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: meta.color }}
                            aria-hidden
                          />
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">
                          {mode === "sequential" ? "1 thread obligatoire" : meta.technical}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Threads" htmlFor="threads" hint={isSequentialMode ? "Forcé à 1" : "1 à N"}>
                <NumberInput
                  id="threads"
                  min={1}
                  max={form.particleCount}
                  value={isSequentialMode ? 1 : form.threads}
                  onChange={(event) => update("threads", Math.trunc(Number(event.target.value)))}
                  disabled={isSequentialMode || run.isRunning}
                />
              </Field>
              <Field label="Particules" htmlFor="particles" hint="N > 0">
                <NumberInput
                  id="particles"
                  min={1}
                  max={200000}
                  value={form.particleCount}
                  onChange={(event) => update("particleCount", Math.trunc(Number(event.target.value)))}
                  disabled={run.isRunning}
                />
              </Field>
              <Field label="Pas" htmlFor="steps" hint="Itérations">
                <NumberInput
                  id="steps"
                  min={1}
                  max={100000}
                  value={form.steps}
                  onChange={(event) => update("steps", Math.trunc(Number(event.target.value)))}
                  disabled={run.isRunning}
                />
              </Field>
              <Field label="Graine" htmlFor="seed" hint="Reproductibilité">
                <NumberInput
                  id="seed"
                  step={1}
                  value={form.seed}
                  onChange={(event) => update("seed", Math.trunc(Number(event.target.value)))}
                  disabled={run.isRunning}
                />
              </Field>
            </div>

            <div className="rounded-lg border border-white/[0.06] bg-white/[0.015]">
              <button
                type="button"
                onClick={() => setAdvancedOpen((open) => !open)}
                aria-expanded={advancedOpen}
                className="flex w-full items-center justify-between px-3 py-2 text-xs text-slate-400 transition hover:text-slate-200"
              >
                <span className="font-medium">Paramètres physiques avancés</span>
                <ChevronDown
                  className={cn("h-4 w-4 transition-transform", advancedOpen && "rotate-180")}
                />
              </button>
              {advancedOpen ? (
                <div className="grid grid-cols-1 gap-3 border-t border-white/[0.06] p-3 sm:grid-cols-3">
                  <Field label="DT" htmlFor="dt">
                    <NumberInput
                      id="dt"
                      step={0.001}
                      min={0}
                      value={form.dt}
                      onChange={(event) => update("dt", Number(event.target.value))}
                      disabled={run.isRunning}
                    />
                  </Field>
                  <Field label="EPS2" htmlFor="eps2">
                    <NumberInput
                      id="eps2"
                      step={0.001}
                      min={0}
                      value={form.softeningSquared}
                      onChange={(event) => update("softeningSquared", Number(event.target.value))}
                      disabled={run.isRunning}
                    />
                  </Field>
                  <Field label="Seuil" htmlFor="threshold">
                    <NumberInput
                      id="threshold"
                      step={0.01}
                      min={0}
                      value={form.neighborThreshold}
                      onChange={(event) => update("neighborThreshold", Number(event.target.value))}
                      disabled={run.isRunning}
                    />
                  </Field>
                </div>
              ) : null}
            </div>

            {validationError ? (
              <p role="alert" className="rounded-md border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-xs text-amber-200">
                {validationError}
              </p>
            ) : null}

            {run.isRunning ? (
              <div className="space-y-3">
                <ProgressBar
                  value={percent}
                  label={`Progression · ${run.progress?.completed ?? 0} / ${run.progress?.total ?? form.steps} pas`}
                  hint={run.status?.status === "queued" ? "Job en file d'attente" : "Exécution sur le moteur Java"}
                />
                <Button
                  variant="secondary"
                  size="md"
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
                Lancer la simulation
              </Button>
            )}

            {run.phase === "idle" && run.error ? (
              <p className="rounded-md border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-xs text-amber-200">
                {run.error}
              </p>
            ) : null}

            <p className="text-[11px] leading-5 text-slate-500">
              Le job est exécuté hors des threads HTTP. La pause et la réinitialisation ne sont
              pas exposées par l'API : arrêter le suivi n'interrompt pas le calcul côté serveur.
            </p>
          </div>
        </Surface>

        <Surface className="overflow-hidden">
          <SurfaceHeader
            title="Espace de particules"
            subtitle={
              liveFrame
                ? `${modeShortLabel(displayMode)} · ${formatInteger(displayParticleCount)} particules · pas ${formatInteger(run.currentStep)} / ${formatInteger(totalSteps)}`
                : "En attente des snapshots du moteur"
            }
            icon={FlaskConical}
            actions={
              <>
                <Badge
                  tone={statusBadgeTone}
                  dot
                  className={run.isRunning ? "animate-pulse" : undefined}
                >
                  {statusText}
                </Badge>
                <div className="hidden items-center gap-0.5 rounded-md border border-white/10 p-0.5 sm:flex">
                  <button
                    type="button"
                    disabled
                    title="Relecture non supportée par l'API"
                    aria-label="Relecture (non supportée)"
                    className="rounded p-1 text-slate-600"
                  >
                    <Play className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled
                    title="Pause indisponible : le moteur n'expose pas d'endpoint de suspension"
                    aria-label="Pause (non disponible)"
                    className="rounded p-1 text-slate-600"
                  >
                    <Pause className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled
                    title="Réinitialisation non supportée par l'API"
                    aria-label="Réinitialisation (non supportée)"
                    className="rounded p-1 text-slate-600"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            }
          />
          <div className="p-4 sm:p-5">
            {run.phase === "error" && run.error ? (
              <ErrorState
                title="La simulation a échoué"
                message={run.error}
                onRetry={validationError ? undefined : launch}
              />
            ) : displayParticles.length > 0 ? (
              <SimulationCanvas
                particles={displayParticles}
                trails={trails}
                height={460}
                ariaLabel={`Visualisation de ${displayParticleCount} particules au pas ${run.currentStep}. Molette pour zoomer, glisser pour déplacer, cliquer pour sélectionner.`}
              />
            ) : run.isRunning ? (
              <div className="relative flex h-[420px] items-center justify-center overflow-hidden rounded-lg border border-white/[0.08] bg-[#060c16] sm:h-[460px]">
                <div aria-hidden className="absolute inset-0 workspace-grid opacity-40" />
                <div className="relative flex flex-col items-center gap-4">
                  <div className="relative h-36 w-36">
                    <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                      <circle cx="70" cy="70" r={ringRadius} fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="6" />
                      <circle
                        cx="70"
                        cy="70"
                        r={ringRadius}
                        fill="none"
                        stroke="#22d3ee"
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringCircumference * (1 - percent / 100)}
                        className="transition-[stroke-dashoffset] duration-300 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-mono text-2xl font-semibold text-white">{percent.toFixed(0)}%</span>
                      <span className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-slate-500">steps</span>
                    </div>
                  </div>
                  <div className="max-w-xs text-center">
                    <p className="text-sm text-slate-200">
                      {run.status?.status === "queued" ? "En file d'attente" : "Premier snapshot en attente"}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      Les frames apparaissent dès que le moteur termine son premier pas réel.
                    </p>
                    <p className="mt-1 font-mono text-xs text-slate-500">
                      {run.progress?.completed ?? 0} / {run.progress?.total ?? form.steps} pas ·{" "}
                      {modeShortLabel(form.mode)}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" leftIcon={<Square className="h-3.5 w-3.5" />} onClick={run.stopTracking}>
                    Arrêter le suivi
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex h-[420px] items-center justify-center sm:h-[460px]">
                <EmptyState
                  icon={FlaskConical}
                  title="En attente d'une exécution"
                  description="Configurez le mode et les paramètres, puis lancez la simulation. Les snapshots réels du moteur Java seront tracés dès le premier pas terminé."
                  className="border-0 bg-transparent"
                />
              </div>
            )}

            {run.phase === "running" || run.phase === "completed" ? (
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-white/[0.06] bg-white/[0.015] px-3 py-2.5 sm:grid-cols-3 xl:grid-cols-6">
                <LiveStat label="Statut" value={statusText} />
                <LiveStat
                  label="Pas courant"
                  value={`${formatInteger(run.currentStep)} / ${formatInteger(totalSteps)}`}
                />
                <LiveStat label="Particules" value={formatInteger(displayParticleCount)} />
                <LiveStat label="Mode" value={modeShortLabel(displayMode)} />
                <LiveStat label="Threads" value={`T = ${displayThreads}`} />
                <LiveStat label="Temps écoulé" value={formatMillis(elapsedMs)} />
              </div>
            ) : null}

            {run.phase === "running" || run.phase === "completed" ? (
              <p className="mt-3 text-[11px] leading-5 text-slate-500">
                Pause indisponible : le moteur n'expose pas d'endpoint de suspension. Les frames sont
                des snapshots réels, sans interpolation physique ; le temps écoulé est mesuré par le
                navigateur et diffère du temps moteur.
              </p>
            ) : null}

            {result ? (
              <div className="mt-4 grid grid-cols-2 gap-4 border-t border-white/[0.06] pt-4 sm:grid-cols-4">
                <Metric label="Temps moteur" value={formatMillis(result.elapsedMillis)} accent="emerald" />
                <Metric label="Rencontres" value={formatInteger(result.meetingCount)} />
                <Metric label="Taux" value={`${formatInteger(result.statistics.meetingRate * 100)} %`} />
                <Metric label="Threads" value={`T = ${result.threads}`} />
              </div>
            ) : null}
          </div>
        </Surface>
      </div>

      {result ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Surface className="overflow-hidden">
            <SurfaceHeader
              title="Statistiques du moteur"
              subtitle="Valeurs finales produites côté Java"
              icon={FlaskConical}
              actions={<Badge tone="emerald" dot>Résultat réel</Badge>}
            />
            <div className="p-4 sm:p-5">
              <DataGrid
                columns={2}
                items={[
                  { label: "Stratégie", value: result.strategy, mono: true },
                  { label: "Mode", value: modeShortLabel(result.mode) },
                  { label: "Temps", value: formatMillis(result.elapsedMillis), mono: true },
                  { label: "Temps (ns)", value: formatInteger(result.elapsedNanos), mono: true },
                  { label: "Rencontres", value: formatInteger(result.meetingCount), mono: true },
                  { label: "Graine", value: String(result.config.seed), mono: true },
                  { label: "Moyenne X", value: formatTiny(result.statistics.meanX), mono: true },
                  { label: "Moyenne Y", value: formatTiny(result.statistics.meanY), mono: true },
                  {
                    label: "Étendue X",
                    value: `${formatTiny(result.statistics.minX)} → ${formatTiny(result.statistics.maxX)}`,
                    mono: true,
                  },
                  {
                    label: "Étendue Y",
                    value: `${formatTiny(result.statistics.minY)} → ${formatTiny(result.statistics.maxY)}`,
                    mono: true,
                  },
                ]}
              />
            </div>
          </Surface>

          <Surface className="overflow-hidden">
            <SurfaceHeader
              title="Validation"
              subtitle="Contrôles de cohérence et de reproductibilité"
              icon={ShieldCheck}
              actions={
                <Badge tone={run.validation?.allPassed ? "emerald" : "neutral"} dot>
                  {run.validation?.allPassed ? "Conforme" : "Non disponible"}
                </Badge>
              }
            />
            <div className="p-4 sm:p-5">
              {run.validation ? (
                <ul className="space-y-2">
                  {run.validation.checks.map((check) => (
                    <li
                      key={check.name}
                      className="flex items-start gap-2 rounded-lg border border-white/[0.05] bg-white/[0.015] px-3 py-2"
                    >
                      {check.passed ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
                      )}
                      <div className="min-w-0">
                        <p className="font-mono text-xs text-slate-200">{check.name}</p>
                        <p className="text-[11px] leading-5 text-slate-500">{check.details}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  compact
                  icon={ShieldCheck}
                  title="Rapport indisponible"
                  description="Le backend n'a pas renvoyé de rapport de validation pour cette exécution."
                />
              )}
              {run.validation ? (
                <p className="mt-3 font-mono text-[11px] text-slate-500">
                  ecartMax = {formatTiny(run.validation.ecartMax)} · généré {run.validation.generatedAt}
                </p>
              ) : null}
            </div>
          </Surface>
        </div>
      ) : null}
    </div>
  );
}
