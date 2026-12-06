import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../utils/cn";

interface SurfaceProps {
  children: ReactNode;
  className?: string;
  flat?: boolean;
}

export function Surface({ children, className, flat = false }: SurfaceProps) {
  return <div className={cn(flat ? "surface-flat" : "surface", className)}>{children}</div>;
}

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  icon?: LucideIcon;
  className?: string;
  id?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  actions,
  icon: Icon,
  className,
  id,
}: SectionHeaderProps) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mono-label flex items-center gap-2">
            {Icon ? <Icon className="h-3.5 w-3.5 text-cyan-400/80" aria-hidden /> : null}
            {eyebrow}
          </p>
        ) : null}
        <h2 id={id} className="mt-1.5 text-lg font-semibold tracking-tight text-white">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-400">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

interface SurfaceHeaderProps {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  className?: string;
  tone?: "default" | "muted";
}

export function SurfaceHeader({
  title,
  subtitle,
  icon: Icon,
  actions,
  className,
  tone = "default",
}: SurfaceHeaderProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3 sm:px-5",
        tone === "muted" && "bg-white/[0.015]",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon ? (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.03] text-cyan-300">
            <Icon className="h-3.5 w-3.5" aria-hidden />
          </span>
        ) : null}
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-slate-100">{title}</h3>
          {subtitle ? <p className="truncate text-xs text-slate-500">{subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}
