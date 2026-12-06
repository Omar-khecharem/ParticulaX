import { useBackend } from "../context/BackendContext";
import { StatusDot, type BadgeTone } from "./Badge";
import { cn } from "../utils/cn";

interface BackendPillProps {
  className?: string;
  labelPrefix?: string;
}

export function BackendPill({ className, labelPrefix }: BackendPillProps) {
  const backend = useBackend();
  const tone: BadgeTone =
    backend.status === "online" ? "emerald" : backend.status === "offline" ? "rose" : "neutral";
  const label =
    backend.status === "online"
      ? "Moteur en ligne"
      : backend.status === "offline"
        ? "Moteur hors ligne"
        : "Connexion…";

  return (
    <button
      type="button"
      onClick={backend.refresh}
      title={backend.error ?? `${label} — cliquer pour actualiser`}
      aria-label={`${label}. Actualiser l'état du backend.`}
      className={cn(
        "group inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-white/20 hover:bg-white/[0.06]",
        className,
      )}
    >
      <StatusDot tone={tone} pulse={backend.status === "online"} />
      <span className="whitespace-nowrap">
        {labelPrefix ? `${labelPrefix} ` : ""}
        {label}
      </span>
      {backend.data ? (
        <span className="hidden font-mono text-[10px] text-slate-500 md:inline">
          v{backend.data.version}
        </span>
      ) : null}
    </button>
  );
}
