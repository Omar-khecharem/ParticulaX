import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../utils/cn";

interface MetricProps {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  accent?: "cyan" | "emerald" | "amber" | "violet" | "neutral";
  className?: string;
  valueClassName?: string;
}

const accentClasses: Record<NonNullable<MetricProps["accent"]>, string> = {
  cyan: "text-cyan-300",
  emerald: "text-emerald-300",
  amber: "text-amber-300",
  violet: "text-violet-300",
  neutral: "text-slate-200",
};

export function Metric({
  label,
  value,
  hint,
  icon: Icon,
  accent = "neutral",
  className,
  valueClassName,
}: MetricProps) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500">
        {Icon ? <Icon className="h-3.5 w-3.5 text-slate-500" aria-hidden /> : null}
        <span className="truncate">{label}</span>
      </div>
      <p
        className={cn(
          "mt-1.5 font-mono text-xl font-semibold tabular-nums tracking-tight",
          accentClasses[accent],
          valueClassName,
        )}
      >
        {value}
      </p>
      {hint ? <p className="mt-0.5 truncate text-[11px] text-slate-500">{hint}</p> : null}
    </div>
  );
}

interface MetricStripProps {
  children: ReactNode;
  className?: string;
  columns?: 2 | 3 | 4;
}

export function MetricStrip({ children, className, columns = 4 }: MetricStripProps) {
  const columnClass =
    columns === 2 ? "sm:grid-cols-2" : columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 xl:grid-cols-4";
  return (
    <div className={cn("grid grid-cols-1 divide-y divide-white/[0.06] sm:divide-y-0", columnClass, className)}>
      {children}
    </div>
  );
}
