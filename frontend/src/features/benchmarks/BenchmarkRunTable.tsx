import type { BenchmarkRun } from "../../types/api";
import { sampleMillis } from "../../lib/benchmark";
import { Badge } from "../../components/Badge";
import { modeColor, modeShortLabel } from "../../lib/modes";
import { formatMillis, formatNumber, formatPercent, formatSpeedup, formatTiny } from "../../lib/format";
import { cn } from "../../utils/cn";

export function BenchmarkRunTable({
  runs,
  showSamples = false,
  className,
}: {
  runs: BenchmarkRun[];
  showSamples?: boolean;
  className?: string;
}) {
  const fastest = runs.reduce<BenchmarkRun | null>(
    (best, run) => (best === null || run.elapsedMillis < best.elapsedMillis ? run : best),
    null,
  );
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className={cn("w-full border-collapse text-sm", showSamples ? "min-w-[920px]" : "min-w-[620px]")}>
        <caption className="sr-only">
          Résultats détaillés de chaque configuration : meilleur temps mesuré, mesures conservées,
          speedup et efficacité calculés, et écart maximal par rapport à la référence séquentielle.
        </caption>
        <thead>
          <tr className="border-b border-white/[0.08] text-left text-[10px] uppercase tracking-[0.12em] text-slate-500">
            <th scope="col" className="px-3 py-2.5 font-medium">
              Stratégie
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">
              Threads
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">
              Temps retenu
            </th>
            {showSamples ? (
              <th scope="col" className="hidden px-3 py-2.5 text-right font-medium lg:table-cell">
                Mesures (ms)
              </th>
            ) : null}
            <th scope="col" className="px-3 py-2.5 text-right font-medium">
              Speedup calculé
            </th>
            <th scope="col" className="hidden px-3 py-2.5 text-right font-medium md:table-cell">
              Efficacité calculée
            </th>
            <th scope="col" className="hidden px-3 py-2.5 text-right font-medium lg:table-cell">
              Écart max
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">
              État
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05]">
          {runs.map((run) => {
            const samples = sampleMillis(run);
            const bestSample = samples.length > 0 ? Math.min(...samples) : null;
            const isFastest = fastest !== null && fastest.mode === run.mode && fastest.threads === run.threads;
            return (
              <tr
                key={`${run.mode}-${run.threads}`}
                className={cn("transition hover:bg-white/[0.02]", isFastest && "bg-emerald-400/[0.025]")}
              >
                <td className="px-3 py-2.5">
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: modeColor(run.mode) }}
                      aria-hidden
                    />
                    <span className="text-slate-200">{modeShortLabel(run.mode)}</span>
                    {run.reference ? <Badge tone="neutral">réf.</Badge> : null}
                    {isFastest ? <Badge tone="emerald">plus rapide</Badge> : null}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-300">
                  T={run.threads}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-100">
                  {formatMillis(run.elapsedMillis)}
                </td>
                {showSamples ? (
                  <td className="hidden px-3 py-2.5 lg:table-cell">
                    {samples.length > 0 ? (
                      <div className="flex flex-wrap justify-end gap-1">
                        {samples.map((sample, index) => (
                          <span
                            key={`${index}-${sample}`}
                            className={cn(
                              "rounded border px-1.5 py-0.5 font-mono text-[10px] tabular-nums",
                              sample === bestSample
                                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
                                : "border-white/[0.08] bg-white/[0.02] text-slate-400",
                            )}
                            title={sample === bestSample ? "Meilleur temps conservé" : "Mesure non retenue"}
                          >
                            {formatNumber(sample, 2)}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="font-mono text-[10px] text-slate-600">—</span>
                    )}
                  </td>
                ) : null}
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                  {formatSpeedup(run.speedup)}
                </td>
                <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums text-slate-300 md:table-cell">
                  {formatPercent(run.efficiency)}
                </td>
                <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums text-slate-400 lg:table-cell">
                  {formatTiny(run.ecartMax)}
                </td>
                <td className="px-3 py-2.5 text-right">
                  {run.ecartMax === 0 ? (
                    <Badge tone="emerald">exact</Badge>
                  ) : (
                    <Badge tone="amber">écart {formatNumber(run.ecartMax, 4)}</Badge>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
