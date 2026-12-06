import {
  Activity,
  ArrowRight,
  Boxes,
  Clock,
  Cpu,
  Gauge,
  GitCompareArrows,
  History as HistoryIcon,
  Layers3,
  Play,
  RefreshCw,
  Server,
  Timer,
  Waypoints,
} from "lucide-react";
import type { RouteId } from "../app/router";
import { useRouter } from "../app/router";
import { Badge, StatusDot } from "../components/Badge";
import { Button } from "../components/Button";
import { DataGrid } from "../components/DataDisplay";
import { EmptyState, ErrorState } from "../components/States";
import { Metric } from "../components/Metric";
import { Skeleton } from "../components/Skeleton";
import { Surface, SurfaceHeader } from "../components/Surface";
import { useBackend } from "../context/BackendContext";
import { useHistory } from "../context/HistoryContext";
import { useSettings } from "../context/SettingsContext";
import { SimulationCanvas } from "../features/simulation/SimulationCanvas";
import { formatInteger, formatMillis, formatRelative } from "../lib/format";
import { modeShortLabel } from "../lib/modes";

const quickActions: Array<{ id: RouteId; label: string; text: string; icon: typeof Gauge }> = [
  {
    id: "experiments",
    label: "Expériences",
    text: "Comparer séquentiel, parallèle simple et threads persistants.",
    icon: GitCompareArrows,
  },
  {
    id: "performance",
    label: "Performance Lab",
    text: "Lire le speedup et l'efficacité à T = 1, 2 et 4.",
    icon: Gauge,
  },
  {
    id: "concurrency",
    label: "Concurrency Lab",
    text: "Comprendre les barrières et la condition de course.",
    icon: Waypoints,
  },
  {
    id: "results",
    label: "Résultats & historique",
    text: "Consulter les exécutions réelles et leurs validations.",
    icon: HistoryIcon,
  },
];

const pipeline = [
  { step: "01", title: "computeAccelerations", text: "Lecture de toutes les positions, écriture des accélérations du bloc." },
  { step: "02", title: "Barrière A", text: "Tous les workers ont fini de lire avant toute écriture de position." },
  { step: "03", title: "updatePositions", text: "Vitesses puis positions mises à jour pour le bloc courant." },
  { step: "04", title: "Barrière B", text: "Tous les workers ont écrit avant le pas suivant." },
];

export function OverviewPage() {
  const { navigate } = useRouter();
  const backend = useBackend();
  const { entries, latestSimulation } = useHistory();
  const { settings } = useSettings();
  const defaults = settings.defaults;
  const recent = entries.slice(0, 5);

  const backendTone =
    backend.status === "online" ? "emerald" : backend.status === "offline" ? "rose" : "neutral";

  return (
    <div className="page-stack">
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <div className="flex flex-col justify-between rounded-xl border border-white/[0.06] bg-gradient-to-br from-cyan-400/[0.04] via-transparent to-transparent px-1 py-1">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="cyan" dot>
                Scientific workspace
              </Badge>
              <Badge tone="neutral">Java SE 17+</Badge>
              <Badge tone="neutral">Moteur déterministe</Badge>
            </div>
            <h1 className="mt-5 max-w-2xl text-3xl font-semibold leading-[1.1] tracking-tight text-white sm:text-4xl xl:text-[2.7rem]">
              Observer la physique.
              <br />
              <span className="text-cyan-300">Mesurer la concurrence.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-slate-400">
              ParticulaX exécute une simulation de particules côté Java, compare les stratégies
              de parallélisation et expose les mesures réelles. L'interface ne calcule jamais la
              physique et n'invente aucun résultat.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <Button
                variant="primary"
                size="md"
                leftIcon={<Play className="h-4 w-4" />}
                onClick={() => navigate("simulation")}
              >
                Lancer une simulation
              </Button>
              <Button
                variant="secondary"
                size="md"
                leftIcon={<Gauge className="h-4 w-4" />}
                onClick={() => navigate("performance")}
              >
                Performance Lab
              </Button>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/[0.06] pt-4 font-mono text-[11px] text-slate-500">
            <span>N = {formatInteger(defaults.particleCount)}</span>
            <span className="text-slate-700">/</span>
            <span>{formatInteger(defaults.steps)} pas</span>
            <span className="text-slate-700">/</span>
            <span>graine {defaults.seed}</span>
            <span className="text-slate-700">/</span>
            <span>2 barrières par pas</span>
          </div>
        </div>

        <Surface className="overflow-hidden">
          <SurfaceHeader
            title="État du moteur"
            subtitle="Serveur HTTP natif du JDK"
            icon={Server}
            actions={
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                <StatusDot tone={backendTone} pulse={backend.status === "online"} />
                {backend.status === "online"
                  ? "En ligne"
                  : backend.status === "offline"
                    ? "Hors ligne"
                    : "Connexion"}
              </span>
            }
          />
          <div className="p-4 sm:p-5">
            {backend.status === "loading" ? (
              <div className="space-y-3">
                <Skeleton className="h-3 w-24" />
                <div className="grid grid-cols-2 gap-3">
                  <Skeleton className="h-10" />
                  <Skeleton className="h-10" />
                  <Skeleton className="h-10" />
                  <Skeleton className="h-10" />
                </div>
              </div>
            ) : backend.status === "offline" ? (
              <ErrorState
                title="Backend indisponible"
                message={backend.error ?? "Impossible de joindre l'API locale."}
                onRetry={backend.refresh}
                retryLabel="Actualiser"
                compact
              >
                <code className="mt-2 block rounded-md border border-white/10 bg-night-900/70 px-2 py-1 font-mono text-[11px] text-amber-200">
                  cd backend; .\scripts\run.ps1
                </code>
              </ErrorState>
            ) : (
              <DataGrid
                items={[
                  { label: "Service", value: backend.data?.service ?? "—", mono: true },
                  { label: "Version", value: backend.data?.version ?? "—", mono: true },
                  { label: "Java", value: backend.data?.javaVersion ?? "—", mono: true },
                  { label: "Statut", value: backend.data?.status ?? "—", mono: true },
                ]}
              />
            )}

            <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
              <span className="text-[11px] text-slate-500">
                Vérifié {formatRelative(backend.lastChecked ? new Date(backend.lastChecked).toISOString() : null)}
              </span>
              <button
                type="button"
                onClick={backend.refresh}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/10 px-2 py-1 text-[11px] text-slate-300 transition hover:bg-white/5"
              >
                <RefreshCw className={backend.status === "loading" ? "h-3 w-3 animate-spin" : "h-3 w-3"} />
                Actualiser
              </button>
            </div>
          </div>
        </Surface>
      </section>

      <Surface className="overflow-hidden">
        <div className="grid grid-cols-1 divide-y divide-white/[0.06] sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
          <div className="px-5 py-4">
            <Metric
              label="Particules"
              value={formatInteger(defaults.particleCount)}
              hint="Configuration par défaut"
              icon={Boxes}
              accent="cyan"
            />
          </div>
          <div className="px-5 py-4">
            <Metric
              label="Pas de simulation"
              value={formatInteger(defaults.steps)}
              hint="Deux phases physiques par pas"
              icon={Timer}
            />
          </div>
          <div className="px-5 py-4">
            <Metric
              label="Threads"
              value={latestSimulation ? `T = ${latestSimulation.threads}` : `T = ${defaults.threads}`}
              hint={latestSimulation ? "Dernière exécution" : "Valeur par défaut"}
              icon={Cpu}
            />
          </div>
          <div className="px-5 py-4">
            <Metric
              label="Dernière exécution"
              value={latestSimulation ? formatMillis(latestSimulation.elapsedMillis) : "—"}
              hint={latestSimulation ? formatRelative(latestSimulation.recordedAt) : "Aucune exécution réelle"}
              icon={Clock}
              accent={latestSimulation ? "emerald" : "neutral"}
            />
          </div>
        </div>
      </Surface>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Surface className="overflow-hidden">
          <SurfaceHeader
            title="Dernière simulation"
            subtitle={
              latestSimulation
                ? `${modeShortLabel(latestSimulation.mode)} · T=${latestSimulation.threads}`
                : "Aucune donnée pour l'instant"
            }
            icon={Activity}
            actions={
              <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />} onClick={() => navigate("results")}>
                Historique
              </Button>
            }
          />
          {latestSimulation ? (
            <div className="p-4 sm:p-5">
              <SimulationCanvas
                particles={latestSimulation.particlesSample}
                height={230}
                interactive={false}
                ariaLabel={`Échantillon de ${latestSimulation.particlesSample.length} particules de la dernière simulation.`}
              />
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Badge tone={latestSimulation.validation?.allPassed ? "emerald" : "neutral"} dot>
                  {latestSimulation.validation?.allPassed ? "Validation conforme" : "Validation non disponible"}
                </Badge>
                <Badge tone="neutral">{formatInteger(latestSimulation.particleCount)} particules</Badge>
                <Badge tone="neutral">{formatInteger(latestSimulation.meetingCount)} rencontres</Badge>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-white/[0.06] pt-4 sm:grid-cols-4">
                <Metric label="Temps" value={formatMillis(latestSimulation.elapsedMillis)} />
                <Metric label="Rencontres" value={formatInteger(latestSimulation.meetingCount)} />
                <Metric label="Taux" value={`${formatInteger(latestSimulation.statistics.meetingRate * 100)} %`} />
                <Metric label="Seed" value={String(latestSimulation.config.seed)} />
              </div>
            </div>
          ) : (
            <div className="p-4 sm:p-5">
              <EmptyState
                icon={Play}
                title="Aucune simulation exécutée"
                description="Lancez une première exécution réelle pour afficher les particules et les statistiques produites par le moteur."
                action={
                  <Button variant="primary" size="sm" leftIcon={<Play className="h-3.5 w-3.5" />} onClick={() => navigate("simulation")}>
                    Ouvrir la simulation live
                  </Button>
                }
              />
            </div>
          )}
        </Surface>

        <Surface className="overflow-hidden">
          <SurfaceHeader
            title="Activité récente"
            subtitle="Exécutions réelles enregistrées localement"
            icon={HistoryIcon}
            actions={
              <Badge tone="neutral">
                {entries.length} {entries.length > 1 ? "entrées" : "entrée"}
              </Badge>
            }
          />
          {recent.length === 0 ? (
            <div className="p-4 sm:p-5">
              <EmptyState
                compact
                icon={Layers3}
                title="Le journal est vide"
                description="Les simulations et benchmarks terminés apparaîtront ici, avec leurs métriques et leur validation."
              />
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {recent.map((entry) => {
                const isSimulation = entry.kind === "simulation";
                const Icon = isSimulation ? Activity : GitCompareArrows;
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => navigate("results")}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/[0.025] sm:px-5"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-cyan-300">
                        <Icon className="h-3.5 w-3.5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm text-slate-200">
                            {isSimulation ? modeShortLabel(entry.mode) : "Benchmark comparatif"}
                          </span>
                          {entry.validation?.allPassed ? (
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" title="Validation conforme" />
                          ) : null}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[11px] text-slate-500">
                          {isSimulation
                            ? `${formatMillis(entry.elapsedMillis)} · T=${entry.threads} · ${formatInteger(entry.particleCount)} particules`
                            : `${entry.runs.length} runs · T=${entry.threads.join(", ")}`}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] text-slate-600">
                        {formatRelative(entry.recordedAt)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Surface>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Surface className="overflow-hidden">
          <SurfaceHeader title="Accès rapides" subtitle="Modules d'analyse" icon={Layers3} />
          <div className="grid gap-px bg-white/[0.05] sm:grid-cols-2">
            {quickActions.map(({ id, label, text, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className="group flex items-start gap-3 bg-night-800 px-4 py-4 text-left transition hover:bg-white/[0.035]"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-400/[0.07] text-cyan-300">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-100">{label}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-cyan-300" />
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-slate-500">{text}</span>
                </span>
              </button>
            ))}
          </div>
        </Surface>

        <Surface className="overflow-hidden">
          <SurfaceHeader
            title="Pipeline physique"
            subtitle="Deux phases, deux rendez-vous par pas"
            icon={Layers3}
          />
          <div className="grid gap-px bg-white/[0.05] sm:grid-cols-2">
            {pipeline.map(({ step, title, text }) => (
              <div key={step} className="bg-night-800 px-4 py-4">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-cyan-300">{step}</span>
                  <span className="h-px flex-1 bg-white/[0.06]" />
                </div>
                <p className="mt-2 font-mono text-xs text-slate-200">{title}</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">{text}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-3 text-[11px] text-slate-500">
            <span>Barrière A protège la lecture, barrière B protège l'écriture</span>
            <span className="font-mono text-cyan-300/80">2 rendez-vous / pas</span>
          </div>
        </Surface>
      </section>
    </div>
  );
}
