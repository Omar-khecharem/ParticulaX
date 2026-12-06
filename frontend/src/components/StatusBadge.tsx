import type { ReactNode } from "react";
import { cn } from "../utils/cn";

export type StatusTone = "success" | "warning" | "neutral";

const toneClasses: Record<StatusTone, string> = {
  success: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  warning: "border-amber-400/20 bg-amber-400/10 text-amber-200",
  neutral: "border-white/10 bg-white/5 text-slate-300",
};

const dotClasses: Record<StatusTone, string> = {
  success: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]",
  warning: "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]",
  neutral: "bg-slate-400",
};

interface StatusBadgeProps {
  children: ReactNode;
  tone?: StatusTone;
}

export function StatusBadge({ children, tone = "neutral" }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium",
        toneClasses[tone],
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", dotClasses[tone])} />
      {children}
    </span>
  );
}
