let defaultPrecision = 2;

export function setDefaultPrecision(precision: number): void {
  defaultPrecision = Math.min(6, Math.max(0, Math.trunc(precision)));
}

export function formatNumber(value: number | null | undefined, digits = defaultPrecision): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(value);
}

export function formatInteger(value: number | null | undefined): string {
  return formatNumber(value, 0);
}

export function formatMillis(millis: number | null | undefined): string {
  if (millis === null || millis === undefined || !Number.isFinite(millis)) {
    return "—";
  }
  if (millis >= 1000) {
    return `${formatNumber(millis / 1000, 2)} s`;
  }
  if (millis >= 1) {
    return `${formatNumber(millis, 1)} ms`;
  }
  return `${formatNumber(millis * 1000, 0)} µs`;
}

export function formatPercent(fraction: number | null | undefined, digits = 1): string {
  if (fraction === null || fraction === undefined || !Number.isFinite(fraction)) {
    return "—";
  }
  return `${formatNumber(fraction * 100, digits)} %`;
}

export function formatSpeedup(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return `${formatNumber(value, digits)}×`;
}

export function formatTiny(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  if (value === 0) return "0";
  if (Math.abs(value) < 0.001) {
    return value.toExponential(2);
  }
  return formatNumber(value, 4);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return "—";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "—";
  const diff = Date.now() - then;
  const abs = Math.abs(diff);
  const formatter = new Intl.RelativeTimeFormat("fr-FR", { numeric: "auto" });
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["year", 31_536_000_000],
    ["month", 2_592_000_000],
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
    ["second", 1_000],
  ];
  for (const [unit, ms] of units) {
    if (abs >= ms || unit === "second") {
      return formatter.format(-Math.round(diff / ms), unit);
    }
  }
  return "à l'instant";
}

export function formatUnit(value: number, unit: string): string {
  if (unit === "steps") return `${formatInteger(value)} pas`;
  if (unit === "runs") return `${formatInteger(value)} runs`;
  return `${formatInteger(value)} ${unit}`;
}

export function pluralize(count: number, singular: string, plural: string): string {
  return count > 1 ? plural : singular;
}
