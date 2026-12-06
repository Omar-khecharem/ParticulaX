import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import type { ValidationReport } from "../../types/api";
import { Badge } from "../../components/Badge";
import { EmptyState } from "../../components/States";
import { Surface, SurfaceHeader } from "../../components/Surface";
import { formatTiny } from "../../lib/format";
import { cn } from "../../utils/cn";

export function ValidationPanel({
  validation,
  className,
  title = "Validation",
}: {
  validation: ValidationReport | null;
  className?: string;
  title?: string;
}) {
  return (
    <Surface className={cn("overflow-hidden", className)}>
      <SurfaceHeader
        title={title}
        subtitle="Comparaison avec la référence séquentielle"
        icon={ShieldCheck}
        actions={
          <Badge tone={validation ? (validation.allPassed ? "emerald" : "rose") : "neutral"} dot>
            {validation ? (validation.allPassed ? "Conforme" : "Anomalie") : "Indisponible"}
          </Badge>
        }
      />
      <div className="p-4 sm:p-5">
        {validation ? (
          <>
            <div className="mb-3 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.015] px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.12em] text-slate-500">Écart max</p>
                <p className="mt-0.5 font-mono text-sm tabular-nums text-slate-200">
                  {formatTiny(validation.ecartMax)}
                </p>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.015] px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.12em] text-slate-500">Contrôles</p>
                <p className="mt-0.5 font-mono text-sm tabular-nums text-slate-200">
                  {validation.checks.filter((check) => check.passed).length}/{validation.checks.length}
                </p>
              </div>
            </div>
            <ul className="space-y-2">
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
                    <p className="font-mono text-xs text-slate-200">{check.name}</p>
                    <p className="text-[11px] leading-5 text-slate-500">{check.details}</p>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <EmptyState
            compact
            icon={ShieldCheck}
            title="Aucun rapport de validation"
            description="La validation est produite par le backend lorsque le job se termine."
          />
        )}
      </div>
    </Surface>
  );
}
