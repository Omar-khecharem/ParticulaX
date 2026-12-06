import { RefreshCw, Server, Wifi, WifiOff } from "lucide-react";
import { Panel } from "../../components/Panel";
import { StatusBadge } from "../../components/StatusBadge";
import { useHealth } from "../../hooks/useHealth";
import { cn } from "../../utils/cn";

export function HealthPanel() {
  const health = useHealth();
  const isOnline = health.status === "online";
  const isLoading = health.status === "loading";
  const ConnectionIcon = isOnline ? Wifi : WifiOff;
  const label = isLoading ? "Connexion" : isOnline ? "En ligne" : "Hors ligne";
  const tone = isLoading ? "neutral" : isOnline ? "success" : "warning";

  return (
    <Panel className="relative overflow-hidden">
      <div className="absolute -right-20 -top-20 h-48 w-48 rounded-full bg-cyan-400/10 blur-3xl" />
      <div className="relative">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-xl border",
                isOnline
                  ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                  : "border-white/10 bg-white/5 text-slate-300",
              )}
            >
              <Server className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Backend Java</p>
              <p className="text-xs text-slate-400">API HTTP native du JDK</p>
            </div>
          </div>
          <StatusBadge tone={tone}>{label}</StatusBadge>
        </div>

        <div className="mt-5 rounded-xl border border-white/10 bg-slate-950/40 p-4 font-mono text-xs">
          <div className="flex items-center gap-2 text-slate-400">
            <ConnectionIcon className="h-3.5 w-3.5" />
            GET /api/health
          </div>
          {health.data ? (
            <dl className="mt-3 grid grid-cols-2 gap-3 text-slate-300">
              <div>
                <dt className="text-slate-500">service</dt>
                <dd>{health.data.service}</dd>
              </div>
              <div>
                <dt className="text-slate-500">version</dt>
                <dd>{health.data.version}</dd>
              </div>
              <div>
                <dt className="text-slate-500">java</dt>
                <dd>{health.data.javaVersion}</dd>
              </div>
              <div>
                <dt className="text-slate-500">status</dt>
                <dd>{health.data.status}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-3 leading-5 text-slate-400" title={health.error ?? undefined}>
              {isLoading
                ? "Interrogation du serveur..."
                : "Démarrez le backend pour activer cette vérification."}
            </p>
          )}
        </div>

        {health.status === "offline" ? (
          <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/5 px-3 py-2 font-mono text-[11px] text-amber-200">
            cd backend; .\scripts\run.ps1
          </div>
        ) : null}

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">Proxy Vite : /api vers localhost:8080</p>
          <button
            type="button"
            onClick={health.refresh}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400/30 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isLoading && "animate-spin")} />
            Actualiser
          </button>
        </div>
      </div>
    </Panel>
  );
}
