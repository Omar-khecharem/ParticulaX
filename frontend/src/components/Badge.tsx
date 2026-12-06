import type { ReactNode } from "react";
import { cn } from "../utils/cn";

export type BadgeTone = "neutral" | "cyan" | "blue" | "emerald" | "amber" | "rose" | "violet";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "border-white/10 bg-white/[0.04] text-slate-300",
  cyan: "border-cyan-400/25 bg-cyan-400/10 text-cyan-200",
  blue: "border-sky-400/25 bg-sky-400/10 text-sky-200",
  emerald: "border-emerald-400/25 bg-emerald-400/10 text-emerald-200",
  amber: "border-amber-400/25 bg-amber-400/10 text-amber-200",
  rose: "border-rose-400/25 bg-rose-400/10 text-rose-200",
  violet: "border-violet-400/25 bg-violet-400/10 text-violet-200",
};

const dotClasses: Record<BadgeTone, string> = {
  neutral: "bg-slate-400",
  cyan: "bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.8)]",
  blue: "bg-sky-300 shadow-[0_0_8px_rgba(56,189,248,0.8)]",
  emerald: "bg-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.8)]",
  amber: "bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.7)]",
  rose: "bg-rose-300 shadow-[0_0_8px_rgba(251,113,133,0.8)]",
  violet: "bg-violet-300 shadow-[0_0_8px_rgba(167,139,250,0.8)]",
};

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}

export function Badge({ tone = "neutral", children, dot = false, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-5",
        toneClasses[tone],
        className,
      )}
    >
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", dotClasses[tone])} /> : null}
      {children}
    </span>
  );
}

export function StatusDot({ tone = "neutral", pulse = false }: { tone?: BadgeTone; pulse?: boolean }) {
  return (
    <span className="relative inline-flex h-2 w-2 items-center justify-center">
      {pulse ? (
        <span className={cn("absolute inline-flex h-full w-full rounded-full opacity-60", dotClasses[tone], "animate-pulse-ring")} />
      ) : null}
      <span className={cn("relative inline-flex h-2 w-2 rounded-full", dotClasses[tone])} />
    </span>
  );
}
