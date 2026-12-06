import type { LucideIcon } from "lucide-react";
import { Panel } from "./Panel";
import { cn } from "../utils/cn";

interface ModuleCardProps {
  icon: LucideIcon;
  name: string;
  description: string;
  state: string;
}

export function ModuleCard({ icon: Icon, name, description, state }: ModuleCardProps) {
  const active = state === "Base active" || state === "Reference";

  return (
    <Panel className="group h-full transition duration-300 hover:-translate-y-0.5 hover:border-cyan-400/30 hover:bg-white/[0.06]">
      <div className="flex items-start justify-between gap-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300 transition group-hover:border-cyan-300/40 group-hover:text-cyan-200">
          <Icon className="h-5 w-5" />
        </div>
        <span
          className={cn(
            "rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider",
            active
              ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
              : "border-white/10 bg-white/5 text-slate-400",
          )}
        >
          {state}
        </span>
      </div>
      <h3 className="mt-4 font-mono text-sm text-cyan-200">{name}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
    </Panel>
  );
}
