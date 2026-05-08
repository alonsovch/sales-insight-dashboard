import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";
import type { DayPoint, Direction, MetricKey } from "@/data/types";
import { severityLabel, severityOfDelta } from "@/lib/severity";

// Why: el padre debe pasar `days` ya recortado a la ventana visible (last7/30/90).
// Eso garantiza que el color de la sparkline coincida con el delta mostrado en
// la card vecina; la severidad se calcula sobre la misma ventana.
type Props = {
  days: DayPoint[];
  metricKey: MetricKey;
  direction: Direction;
  label: string;
  height?: number;
};

const SEVERITY_STROKE: Record<"positive" | "neutral" | "negative", string> = {
  positive: "#059669",
  negative: "#e11d48",
  neutral: "#94a3b8",
};

export function Sparkline({
  days,
  metricKey,
  direction,
  label,
  height = 36,
}: Props) {
  const series = days.map((d) => ({
    date: d.date,
    value: d.metrics[metricKey],
  }));

  const firstNonNull = series.find((p) => p.value != null)?.value ?? null;
  let lastNonNull: number | null = null;
  for (let i = series.length - 1; i >= 0; i--) {
    const v = series[i]?.value;
    if (v != null) {
      lastNonNull = v;
      break;
    }
  }
  const deltaAbs =
    firstNonNull != null && lastNonNull != null
      ? lastNonNull - firstNonNull
      : null;
  const severity = severityOfDelta(direction, deltaAbs);
  const stroke = SEVERITY_STROKE[severity];
  const hasAnyValue = series.some((p) => p.value != null);

  if (!hasAnyValue) {
    return (
      <div
        className="flex items-center text-xs text-slate-400"
        style={{ height }}
        aria-label={`${label}: sin datos en la ventana`}
      >
        Sin datos
      </div>
    );
  }

  return (
    <div
      className="w-full"
      style={{ height }}
      role="img"
      aria-label={`Tendencia de ${label}: ${severityLabel(severity)}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={series} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Line
            type="monotone"
            dataKey="value"
            stroke={stroke}
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
