import type { ReactNode } from "react";
import { cn } from "../utils/cn";

export interface DataItem {
  label: string;
  value: ReactNode;
  mono?: boolean;
  hint?: string;
}

export function DataGrid({
  items,
  columns = 2,
  className,
}: {
  items: DataItem[];
  columns?: 1 | 2 | 3;
  className?: string;
}) {
  const columnClass =
    columns === 1 ? "grid-cols-1" : columns === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2";
  return (
    <dl className={cn("grid gap-x-6 gap-y-3.5", columnClass, className)}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-500">
            {item.label}
          </dt>
          <dd
            className={cn(
              "mt-0.5 truncate text-sm text-slate-200",
              item.mono && "font-mono tabular-nums",
            )}
            title={typeof item.value === "string" ? item.value : undefined}
          >
            {item.value}
          </dd>
          {item.hint ? <p className="mt-0.5 text-[11px] text-slate-500">{item.hint}</p> : null}
        </div>
      ))}
    </dl>
  );
}

export function DataLine({
  label,
  value,
  mono = true,
  className,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 text-sm", className)}>
      <span className="text-slate-500">{label}</span>
      <span className={cn("text-slate-200", mono && "font-mono tabular-nums")}>{value}</span>
    </div>
  );
}
