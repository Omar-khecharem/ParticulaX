import { useMemo, useState } from "react";
import {
  FlaskConical,
  Gauge,
  History,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { SegmentedControl, TextInput } from "../components/Field";
import { PageHeader } from "../components/PageHeader";
import { EmptyState } from "../components/States";
import { Surface, SurfaceHeader } from "../components/Surface";
import { HistoryDetail } from "../features/results/HistoryDetail";
import { useHistory } from "../context/HistoryContext";
import { useRouter } from "../app/router";
import { useToast } from "../context/ToastContext";
import { summarizeBenchmark } from "../lib/benchmark";
import {
  formatInteger,
  formatMillis,
  formatShortDate,
  formatSpeedup,
  pluralize,
} from "../lib/format";
import { modeLabel, modeShortLabel } from "../lib/modes";
import { cn } from "../utils/cn";

type Filter = "all" | "simulation" | "benchmark";

export function ResultsPage() {
  const { entries, remove, clear } = useHistory();
  const { navigate } = useRouter();
  const { push } = useToast();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filter !== "all" && entry.kind !== filter) return false;
      if (!term) return true;
      const haystack =
        entry.kind === "simulation"
          ? `${entry.id} ${entry.mode} ${modeLabel(entry.mode)} ${entry.threads}`
          : `${entry.id} ${entry.modes.join(" ")} ${entry.threads.join(" ")}`;
      return haystack.toLowerCase().includes(term);
    });
  }, [entries, filter, query]);

  const selected = filtered.find((entry) => entry.id === selectedId) ?? filtered[0] ?? null;

  const handleClear = () => {
    const count = entries.length;
    clear();
    setConfirmingClear(false);
    setSelectedId(null);
    push({
      tone: "info",
      title: "Historique vidé",
      description: `${count} ${pluralize(count, "entrée supprimée", "entrées supprimées")} du stockage local.`,
    });
  };

  const handleRemove = (id: string) => {
    remove(id);
    push({ tone: "info", title: "Exécution supprimée de l'historique local" });
  };

  if (entries.length === 0) {
    return (
      <div className="page-stack">
        <PageHeader
          eyebrow="Results & History"
          title="Résultats et historique"
          icon={History}
          description="Retrouvez les simulations et benchmarks exécutés depuis ce navigateur, avec leurs métriques et leur validation."
          meta={<Badge tone="neutral">Stockage local</Badge>}
        />
        <Surface>
          <EmptyState
            className="border-0 bg-transparent"
            icon={History}
            title="Aucune exécution enregistrée"
            description="L'historique se remplit automatiquement après chaque simulation ou benchmark terminé. Les données restent dans ce navigateur."
            action={
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                <Button variant="primary" size="sm" onClick={() => navigate("simulation")}>
                  Lancer une simulation
                </Button>
                <Button variant="secondary" size="sm" onClick={() => navigate("performance")}>
                  Comparer les modes
                </Button>
              </div>
            }
          />
        </Surface>
        <p className="text-[11px] leading-5 text-slate-500">
          Aucun résultat n'est inventé : seules les exécutions réellement renvoyées par le moteur
          Java sont conservées.
        </p>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Results & History"
        title="Résultats et historique"
        icon={History}
        description="Retrouvez les simulations et benchmarks exécutés depuis ce navigateur, avec leurs métriques et leur validation."
        meta={
          <>
            <Badge tone="neutral" dot>
              {entries.length} {pluralize(entries.length, "exécution", "exécutions")}
            </Badge>
            <Badge tone="cyan">Stockage local</Badge>
            <Badge tone="neutral">30 entrées max.</Badge>
          </>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => setConfirmingClear(true)}
          >
            Vider l'historique
          </Button>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(400px,460px)]">
        <Surface className="overflow-hidden">
          <SurfaceHeader
            title="Historique local"
            subtitle={`${filtered.length} ${pluralize(filtered.length, "entrée affichée", "entrées affichées")}`}
            icon={History}
            actions={<Badge tone="neutral">{entries.length}/30</Badge>}
          />

          <div className="flex flex-col gap-2 border-b border-white/[0.06] p-3 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
              />
              <TextInput
                aria-label="Rechercher dans l'historique"
                placeholder="Rechercher un mode, un identifiant…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-9 pl-8 pr-8"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Effacer la recherche"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 transition hover:bg-white/5 hover:text-slate-300"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <SegmentedControl
              ariaLabel="Filtrer l'historique par type d'exécution"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "Tout" },
                { value: "simulation", label: "Simulations" },
                { value: "benchmark", label: "Benchmarks" },
              ]}
            />
          </div>

          {confirmingClear ? (
            <div className="flex flex-col gap-2 border-b border-rose-400/20 bg-rose-500/[0.07] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-rose-100/90">
                Supprimer les {entries.length} entrées de ce navigateur ?
              </p>
              <div className="flex items-center gap-2">
                <Button variant="danger" size="sm" onClick={handleClear}>
                  Confirmer
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmingClear(false)}>
                  Annuler
                </Button>
              </div>
            </div>
          ) : null}

          {filtered.length === 0 ? (
            <div className="p-4">
              <EmptyState
                compact
                icon={Search}
                title="Aucun résultat pour ces filtres"
                description="Modifiez la recherche ou revenez à la liste complète."
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setFilter("all");
                      setQuery("");
                    }}
                  >
                    Effacer les filtres
                  </Button>
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {filtered.map((entry) => {
                const active = selected?.id === entry.id;
                const isSimulation = entry.kind === "simulation";
                const Icon = isSimulation ? FlaskConical : Gauge;
                const summary = isSimulation ? null : summarizeBenchmark(entry.runs);
                const title = isSimulation
                  ? `${modeShortLabel(entry.mode)} · T=${entry.threads}`
                  : `Benchmark · ${entry.runs.length} runs`;
                const subtitle = isSimulation
                  ? `${formatShortDate(entry.recordedAt)} · N=${formatInteger(entry.config.particleCount)} · ${formatInteger(entry.config.steps)} pas`
                  : `${formatShortDate(entry.recordedAt)} · N=${formatInteger(entry.config.particleCount)} · threads ${entry.threads.map((t) => `T${t}`).join(" · ")}`;
                const metric = isSimulation
                  ? formatMillis(entry.elapsedMillis)
                  : summary?.bestSpeedupRun
                    ? formatSpeedup(summary.bestSpeedupRun.speedup)
                    : "—";
                const metricLabel = isSimulation ? "temps" : "speedup";

                return (
                  <li key={entry.id} className="relative">
                    {active ? (
                      <span
                        aria-hidden
                        className="absolute inset-y-0 left-0 w-0.5 bg-cyan-400"
                      />
                    ) : null}
                    <button
                      type="button"
                      aria-current={active ? "true" : undefined}
                      onClick={() => setSelectedId(entry.id)}
                      className={cn(
                        "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left transition-colors",
                        active ? "bg-cyan-400/[0.055]" : "hover:bg-white/[0.025]",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                          isSimulation
                            ? "border-sky-400/20 bg-sky-400/[0.08] text-sky-300"
                            : "border-violet-400/20 bg-violet-400/[0.08] text-violet-300",
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-slate-200">{title}</span>
                          <span
                            aria-hidden
                            className={cn(
                              "h-1.5 w-1.5 shrink-0 rounded-full",
                              entry.validation?.allPassed ? "bg-emerald-300" : "bg-slate-600",
                            )}
                          />
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                          {subtitle}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="block font-mono text-sm tabular-nums text-slate-200">
                          {metric}
                        </span>
                        <span className="block text-[10px] uppercase tracking-[0.12em] text-slate-600">
                          {metricLabel}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="border-t border-white/[0.06] px-4 py-2.5">
            <p className="text-[11px] leading-5 text-slate-600">
              Les entrées restent dans ce navigateur. Les particules y sont conservées sous forme
              d'échantillon.
            </p>
          </div>
        </Surface>

        <HistoryDetail record={selected} onRemove={handleRemove} />
      </div>
    </div>
  );
}
