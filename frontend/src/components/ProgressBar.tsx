import { cn } from "../utils/cn";

type ProgressTone = "cyan" | "emerald" | "amber" | "violet";

const fills: Record<ProgressTone, string> = {
  cyan: "bg-gradient-to-r from-cyan-500 to-cyan-300",
  emerald: "bg-gradient-to-r from-emerald-500 to-emerald-300",
  amber: "bg-gradient-to-r from-amber-500 to-amber-300",
  violet: "bg-gradient-to-r from-violet-500 to-violet-300",
};

interface ProgressBarProps {
  value: number;
  label: string;
  hint?: string;
  tone?: ProgressTone;
  showValue?: boolean;
  className?: string;
}

export function ProgressBar({
  value,
  label,
  hint,
  tone = "cyan",
  showValue = true,
  className,
}: ProgressBarProps) {
  const bounded = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="text-slate-400">{label}</span>
        {showValue ? (
          <span className="font-mono tabular-nums text-slate-300">{bounded.toFixed(0)} %</span>
        ) : null}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(bounded)}
        className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]"
      >
        <div
          className={cn("h-full rounded-full transition-[width] duration-300 ease-out", fills[tone])}
          style={{ width: `${bounded}%` }}
        />
      </div>
      {hint ? <p className="text-[11px] text-slate-500">{hint}</p> : null}
    </div>
  );
}
