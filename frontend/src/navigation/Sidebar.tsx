import { Atom } from "lucide-react";
import { useRouter } from "../app/router";
import { useBackend } from "../context/BackendContext";
import { cn } from "../utils/cn";
import { NAV_GROUPS } from "../navigation/navConfig";

export function Sidebar() {
  const { route, navigate } = useRouter();
  const backend = useBackend();

  return (
    <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col border-r border-white/[0.06] bg-[#060c16] lg:flex">
      <div className="flex items-center gap-3 px-5 py-5">
        <button
          type="button"
          onClick={() => navigate("overview")}
          className="flex items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60"
          aria-label="ParticulaX — revenir à la vue d'ensemble"
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
            <Atom className="h-4 w-4" aria-hidden />
            <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
          </span>
          <span>
            <span className="block text-sm font-semibold tracking-tight text-white">ParticulaX</span>
            <span className="block text-[10px] uppercase tracking-[0.16em] text-slate-500">
              Scientific workspace
            </span>
          </span>
        </button>
      </div>
      <div className="mx-5 h-px bg-white/[0.06]" />

      <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto scrollbar-slim px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.id} className="mb-5 last:mb-0">
            <p className="mono-label px-3 pb-2">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = item.id === route;
                const Icon = item.icon;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => navigate(item.id)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                        active
                          ? "bg-cyan-400/[0.08] text-white"
                          : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200",
                      )}
                    >
                      {active ? (
                        <span className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-cyan-300" />
                      ) : null}
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-cyan-300" : "text-slate-500 group-hover:text-slate-300",
                        )}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1 truncate text-sm">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/[0.06] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="mono-label">Backend</span>
          <span
            className={cn(
              "font-mono text-[10px]",
              backend.status === "online" ? "text-emerald-400" : "text-slate-500",
            )}
          >
            {backend.status === "online" ? "OK" : backend.status === "offline" ? "OFF" : "…"}
          </span>
        </div>
        <p className="mt-1 truncate text-xs text-slate-400">
          {backend.data ? `${backend.data.service} · Java ${backend.data.javaVersion}` : "En attente du serveur Java"}
        </p>
        <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-3 font-mono text-[10px] text-slate-600">
          <span>v0.1.0</span>
          <span>Java SE · React</span>
        </div>
      </div>
    </aside>
  );
}
