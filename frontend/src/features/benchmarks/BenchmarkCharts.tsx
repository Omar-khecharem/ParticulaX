import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BenchmarkRun, SimulationMode } from "../../types/api";
import { MODE_ORDER, modeColor, modeShortLabel } from "../../lib/modes";
import {
  formatMillis,
  formatNumber,
  formatPercent,
  formatSpeedup,
  formatTiny,
} from "../../lib/format";
import { sampleMillis } from "../../lib/benchmark";
import { Surface, SurfaceHeader } from "../../components/Surface";
import { Gauge, GitCompareArrows, Timer, TrendingUp } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const AXIS_TICK = { fill: "#64748b", fontSize: 11 } as const;
const AXIS_LABEL = { fill: "#64748b", fontSize: 10 } as const;

interface ChartCardProps {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  children: ReactNode;
  height?: number;
  className?: string;
}

function ChartCard({ title, subtitle, icon, children, height = 290, className }: ChartCardProps) {
  return (
    <Surface className={className}>
      <SurfaceHeader title={title} subtitle={subtitle} icon={icon} />
      <div className="px-2 py-4 sm:px-3" style={{ height }}>
        {children}
      </div>
    </Surface>
  );
}

function presentModes(runs: BenchmarkRun[]) {
  return MODE_ORDER.filter((mode) => runs.some((run) => run.mode === mode));
}

type Metric = "elapsedMillis" | "speedup" | "efficiency";

interface ChartRow {
  label: string;
  threads: number;
  idealThreads: number;
  [mode: string]: string | number;
}

function buildThreadData(runs: BenchmarkRun[], key: Metric): ChartRow[] {
  const threads = Array.from(new Set(runs.map((run) => run.threads))).sort((a, b) => a - b);
  return threads.map((thread) => {
    const row: ChartRow = { label: `T=${thread}`, threads: thread, idealThreads: thread };
    for (const mode of presentModes(runs)) {
      const run = runs.find((item) => item.mode === mode && item.threads === thread);
      if (run) row[mode] = run[key];
    }
    return row;
  });
}

interface TooltipItem {
  dataKey?: string | number;
  value?: number | string;
  payload?: Record<string, unknown>;
}

function metricValue(run: BenchmarkRun, metric: Metric): string {
  if (metric === "elapsedMillis") return formatMillis(run.elapsedMillis);
  if (metric === "speedup") return formatSpeedup(run.speedup);
  return formatPercent(run.efficiency);
}

function RunTooltipBody({ run }: { run: BenchmarkRun }) {
  const samples = sampleMillis(run);
  return (
    <div key={`${run.mode}-${run.threads}`} className="border-t border-white/[0.06] py-2 first:border-0 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-slate-200">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: modeColor(run.mode) }}
            aria-hidden
          />
          {modeShortLabel(run.mode)}
        </span>
        <span className="font-mono tabular-nums text-slate-100">{metricValue(run, "elapsedMillis")}</span>
      </div>
      <p className="mt-1 font-mono text-[10px] text-slate-500">
        T={run.threads} · speedup {formatSpeedup(run.speedup)} · efficacité {formatPercent(run.efficiency)}
      </p>
      <p className="mt-0.5 font-mono text-[10px] text-slate-500">
        {samples.length > 0
          ? `mesures : ${samples.map((sample) => formatMillis(sample)).join(" / ")}`
          : "mesure unique"}
      </p>
      <p className="mt-0.5 font-mono text-[10px] text-slate-600">
        ecartMax {formatTiny(run.ecartMax)} · temps retenu = meilleur mesuré
      </p>
    </div>
  );
}

function ThreadTooltip({
  active,
  payload,
  label,
  runs,
}: {
  active?: boolean;
  payload?: readonly TooltipItem[];
  label?: string | number;
  runs: BenchmarkRun[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const thread = Number(String(label ?? "").replace(/[^\d]/g, ""));
  const matched = payload
    .map((item) => {
      const mode = String(item.dataKey ?? "") as SimulationMode;
      return runs.find((run) => run.mode === mode && run.threads === thread);
    })
    .filter((run): run is BenchmarkRun => Boolean(run));
  if (matched.length === 0) return null;
  return (
    <div className="min-w-[230px] rounded-lg border border-white/15 bg-[#0a1424] p-3 text-xs shadow-xl">
      <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500">
        Threads T={thread}
      </p>
      {matched.map((run) => (
        <RunTooltipBody key={`${run.mode}-${run.threads}`} run={run} />
      ))}
    </div>
  );
}

interface StrategyDatum {
  mode: SimulationMode;
  name: string;
  elapsedMillis: number;
  speedup: number;
  efficiency: number;
  threads: number;
  ecartMax: number;
  run: BenchmarkRun;
}

function StrategyTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly TooltipItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload as StrategyDatum | undefined;
  if (!datum) return null;
  return (
    <div className="min-w-[230px] rounded-lg border border-white/15 bg-[#0a1424] p-3 text-xs shadow-xl">
      <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500">
        {datum.threads === 1 ? "Référence · T=1" : `Comparaison · T=${datum.threads}`}
      </p>
      <RunTooltipBody run={datum.run} />
    </div>
  );
}

export function ExecutionTimeChart({ runs, className }: { runs: BenchmarkRun[]; className?: string }) {
  const data = buildThreadData(runs, "elapsedMillis");
  return (
    <ChartCard
      title="Temps d'exécution"
      subtitle="meilleur temps mesuré par configuration — barres groupées par nombre de threads"
      icon={Timer}
      className={className}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 14, left: 4, bottom: 16 }}>
          <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            interval={0}
            label={{ value: "Threads (T)", position: "insideBottom", offset: -8, ...AXIS_LABEL }}
          />
          <YAxis
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            width={58}
            tickFormatter={(value: number) => formatNumber(value, 0)}
            label={{ value: "Temps (ms)", angle: -90, position: "insideLeft", ...AXIS_LABEL }}
          />
          <Tooltip content={<ThreadTooltip runs={runs} />} cursor={{ fill: "rgba(148,163,184,0.06)" }} />
          <Legend wrapperStyle={{ fontSize: 11, color: "#94a3b8" }} iconType="circle" iconSize={7} />
          {presentModes(runs).map((mode) => (
            <Bar
              key={mode}
              dataKey={mode}
              name={modeShortLabel(mode)}
              fill={modeColor(mode)}
              radius={[3, 3, 0, 0]}
              maxBarSize={26}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function SpeedupChart({ runs, className }: { runs: BenchmarkRun[]; className?: string }) {
  const data = buildThreadData(runs, "speedup");
  return (
    <ChartCard
      title="Speedup calculé"
      subtitle="T(1) / T(n) — la ligne pointillée représente l'accélération linéaire idéale"
      icon={TrendingUp}
      className={className}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 14, left: 4, bottom: 16 }}>
          <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            interval={0}
            label={{ value: "Threads (T)", position: "insideBottom", offset: -8, ...AXIS_LABEL }}
          />
          <YAxis
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            width={52}
            tickFormatter={(value: number) => `${formatNumber(value, 1)}×`}
            label={{ value: "Speedup (×)", angle: -90, position: "insideLeft", ...AXIS_LABEL }}
          />
          <Tooltip content={<ThreadTooltip runs={runs} />} />
          <Legend wrapperStyle={{ fontSize: 11, color: "#94a3b8" }} iconType="circle" iconSize={7} />
          <Line
            type="linear"
            dataKey="idealThreads"
            name="Idéal linéaire"
            stroke="#475569"
            strokeDasharray="4 4"
            strokeWidth={1.5}
            dot={false}
            connectNulls
          />
          {presentModes(runs).map((mode) => (
            <Line
              key={mode}
              type="monotone"
              dataKey={mode}
              name={modeShortLabel(mode)}
              stroke={modeColor(mode)}
              strokeWidth={2}
              dot={{ r: 3, fill: modeColor(mode) }}
              activeDot={{ r: 5 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function EfficiencyChart({ runs, className }: { runs: BenchmarkRun[]; className?: string }) {
  const data = buildThreadData(runs, "efficiency");
  const maxEfficiency = Math.max(1, ...runs.map((run) => run.efficiency));
  const domainMax = Math.ceil(maxEfficiency * 1.05 * 10) / 10;
  return (
    <ChartCard
      title="Efficacité parallèle calculée"
      subtitle="speedup / T — 100 % correspond à une accélération parfaitement linéaire"
      icon={Gauge}
      className={className}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 14, left: 4, bottom: 16 }}>
          <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            interval={0}
            label={{ value: "Threads (T)", position: "insideBottom", offset: -8, ...AXIS_LABEL }}
          />
          <YAxis
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            width={52}
            domain={[0, domainMax]}
            tickFormatter={(value: number) => `${formatNumber(value * 100, 0)} %`}
            label={{ value: "Efficacité (%)", angle: -90, position: "insideLeft", ...AXIS_LABEL }}
          />
          <Tooltip content={<ThreadTooltip runs={runs} />} />
          <Legend wrapperStyle={{ fontSize: 11, color: "#94a3b8" }} iconType="circle" iconSize={7} />
          <ReferenceLine
            y={1}
            stroke="#475569"
            strokeDasharray="4 4"
            label={{ value: "100 %", position: "insideTopRight", fill: "#64748b", fontSize: 10 }}
          />
          {presentModes(runs).map((mode) => (
            <Line
              key={mode}
              type="monotone"
              dataKey={mode}
              name={modeShortLabel(mode)}
              stroke={modeColor(mode)}
              strokeWidth={2}
              dot={{ r: 3, fill: modeColor(mode) }}
              activeDot={{ r: 5 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function StrategyComparisonChart({
  runs,
  className,
}: {
  runs: BenchmarkRun[];
  className?: string;
}) {
  const maxThread = Math.max(1, ...runs.map((run) => run.threads));
  const data = MODE_ORDER.map((mode) => {
    const targetThread = mode === "sequential" ? 1 : maxThread;
    const run = runs.find((item) => item.mode === mode && item.threads === targetThread);
    if (!run) return null;
    return {
      mode,
      name: modeShortLabel(mode),
      elapsedMillis: run.elapsedMillis,
      speedup: run.speedup,
      efficiency: run.efficiency,
      threads: run.threads,
      ecartMax: run.ecartMax,
      run,
    } satisfies StrategyDatum;
  }).filter((item): item is StrategyDatum => Boolean(item));

  return (
    <ChartCard
      title="Comparaison des stratégies"
      subtitle={`meilleur temps mesuré à T=${maxThread} — référence séquentielle T=1 incluse`}
      icon={GitCompareArrows}
      className={className}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 4, bottom: 16 }}>
          <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            tickFormatter={(value: number) => formatNumber(value, 0)}
            label={{ value: "Temps (ms)", position: "insideBottom", offset: -8, ...AXIS_LABEL }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={116}
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<StrategyTooltip />} cursor={{ fill: "rgba(148,163,184,0.06)" }} />
          <Bar dataKey="elapsedMillis" name="Temps mesuré (ms)" radius={[0, 3, 3, 0]} maxBarSize={22}>
            {data.map((item) => (
              <Cell key={item.mode} fill={modeColor(item.mode)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
