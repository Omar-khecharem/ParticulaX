import { CheckCircle2, History, Trash2, XCircle } from "lucide-react";
import type { HistoryRecord } from "../../types/history";
import type { ValidationReport } from "../../types/api";
import { Badge } from "../../components/Badge";
import { DataGrid } from "../../components/DataDisplay";
import { EmptyState } from "../../components/States";
import { Metric } from "../../components/Metric";
import { Surface, SurfaceHeader } from "../../components/Surface";
import { SimulationCanvas } from "../simulation/SimulationCanvas";
import { BenchmarkRunTable } from "../benchmarks/BenchmarkRunTable";
import { summarizeBenchmark } from "../../lib/benchmark";
import { formatDateTime, formatInteger, formatMillis, formatPercent, formatSpeedup } from "../../lib/format";
import { modeShortLabel } from "../../lib/modes";

function ChecksList({ validation }: { validation: ValidationReport | null }) {
  if (!validation) {
    return (
      <EmptyState
        compact
        icon={CheckCircle2}
        title="Aucun rapport de validation"
        description="Le backend n'a pas renvoyé de rapport pour cette exécution."
      />
    );
  }
  return (
    <ul className="space-y-1.5">
      {validation.checks.map((check) => (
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
            <p className="font-mono text-[11px] text-slate-200">{check.name}</p>
            <p className="text-[11px] leading-5 text-slate-500">{check.details}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ConfigBlock({ record }: { record: HistoryRecord }) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.015] p-3">
      <p className="mono-label mb-2.5">Configuration</p>
      <DataGrid
        columns={2}
        items={[
          { label: "Particules", value: formatInteger(record.config.particleCount), mono: true },
          { label: "Pas", value: formatInteger(record.config.steps), mono: true },
          { label: "Graine", value: String(record.config.seed), mono: true },
          { label: "DT", value: String(record.config.dt), mono: true },
          { label: "EPS2", value: String(record.config.softeningSquared), mono: true },
          { label: "Seuil", value: String(record.config.neighborThreshold), mono: true },
        ]}
      />
    </div>
  );
}

export function HistoryDetail({
  record,
  onRemove,
}: {
  record: HistoryRecord | null;
  onRemove: (id: string) => void;
}) {
  if (!record) {
    return (
      <Surface className="overflow-hidden xl:sticky xl:top-[4.75rem]">
        <SurfaceHeader title="Détail" subtitle="Sélectionnez une exécution" icon={History} />
        <div className="p-5">
          <EmptyState
            icon={History}
            title="Aucune exécution sélectionnée"
            description="Choisissez une simulation ou un benchmark dans la liste pour afficher ses métriques, sa configuration et son rapport de validation."
          />
        </div>
      </Surface>
    );
  }

  const isSimulation = record.kind === "simulation";
  const summary = isSimulation ? null : summarizeBenchmark(record.runs);
  const title = isSimulation
    ? `${modeShortLabel(record.mode)} · T=${record.threads}`
    : `Benchmark · ${record.runs.length} configurations`;

  return (
    <Surface className="overflow-hidden xl:sticky xl:top-[4.75rem]">
      <SurfaceHeader
        title={title}
        subtitle={formatDateTime(record.recordedAt)}
        icon={History}
        actions={
          <>
            <Badge tone={isSimulation ? "blue" : "violet"} dot>
              {isSimulation ? "Simulation" : "Benchmark"}
            </Badge>
            <button
              type="button"
              onClick={() => onRemove(record.id)}
              aria-label="Supprimer cette exécution de l'historique"
              className="rounded-md border border-white/10 p-1.5 text-slate-500 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        }
      />
      <div className="max-h-[calc(100vh-10rem)] space-y-4 overflow-y-auto scrollbar-slim p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={record.validation?.allPassed ? "emerald" : "neutral"} dot>
            {record.validation?.allPassed ? "Validation conforme" : "Validation partielle"}
          </Badge>
          <Badge tone="neutral">{record.id.slice(0, 8)}</Badge>
        </div>

        {isSimulation ? (
          <>
            <div className="grid grid-cols-2 gap-4">
              <Metric label="Temps" value={formatMillis(record.elapsedMillis)} accent="emerald" />
              <Metric label="Rencontres" value={formatInteger(record.meetingCount)} />
              <Metric label="Taux" value={formatPercent(record.statistics.meetingRate)} />
              <Metric label="Threads" value={`T = ${record.threads}`} />
            </div>
            <SimulationCanvas
              particles={record.particlesSample}
              height={220}
              ariaLabel={`Échantillon de ${record.particlesSample.length} particules de cette simulation.`}
            />
            <p className="text-[10px] text-slate-600">
              Échantillon de positions conservé dans l'historique local.
            </p>
            <ConfigBlock record={record} />
            <div>
              <p className="mono-label mb-2">Validation</p>
              <ChecksList validation={record.validation} />
            </div>
          </>
        ) : (
          <>
            {summary ? (
              <div className="grid grid-cols-2 gap-4">
                <Metric
                  label="Meilleur speedup"
                  value={summary.bestSpeedupRun ? formatSpeedup(summary.bestSpeedupRun.speedup) : "—"}
                  hint={summary.bestSpeedupRun ? `T=${summary.bestSpeedupRun.threads}` : undefined}
                  accent="emerald"
                />
                <Metric
                  label="Temps minimal"
                  value={summary.bestTimeRun ? formatMillis(summary.bestTimeRun.elapsedMillis) : "—"}
                  hint={summary.bestTimeRun ? modeShortLabel(summary.bestTimeRun.mode) : undefined}
                />
                <Metric
                  label="Efficacité moy."
                  value={summary.meanEfficiency !== null ? formatPercent(summary.meanEfficiency) : "—"}
                />
                <Metric label="Threads couverts" value={record.threads.map((t) => `T${t}`).join(" · ")} />
              </div>
            ) : null}
            <ConfigBlock record={record} />
            <div>
              <p className="mono-label mb-2">Runs</p>
              <div className="overflow-hidden rounded-lg border border-white/[0.06]">
                <BenchmarkRunTable runs={record.runs} />
              </div>
            </div>
            <div>
              <p className="mono-label mb-2">Validation</p>
              <ChecksList validation={record.validation} />
            </div>
          </>
        )}
      </div>
    </Surface>
  );
}
