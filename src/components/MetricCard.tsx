import type { ReactNode } from "react";
import type { DayPoint, MetricDef, WindowName } from "@/data/types";
import {
  FLAT_DELTA,
  NULL_PLACEHOLDER,
  deltaArrow,
  formatDelta,
  formatMetricValue,
  formatWindowLabel,
} from "@/lib/format";
import {
  severityClasses,
  severityLabel,
  severityOfDelta,
} from "@/lib/severity";
import { Sparkline } from "@/components/Sparkline";

// Why: el subset de WindowName que tiene formato de label propio en `formatWindowLabel`.
export type CurrentWindow = Extract<WindowName, "last7" | "last30" | "last90">;

type Props = {
  metricDef: MetricDef;
  current: number | null;
  previous: number | null;
  window: { current: CurrentWindow; previous: WindowName };
  trendDays?: DayPoint[];
  children?: ReactNode;
};

export function MetricCard({
  metricDef,
  current,
  previous,
  window,
  trendDays,
  children,
}: Props) {
  const deltaAbs =
    current != null && previous != null ? current - previous : null;
  const deltaText = formatDelta(metricDef.key, current, previous);
  // Why: cuando el delta redondea a cero (FLAT_DELTA) lo tratamos como neutro
  // visualmente, aunque algebraicamente no sea cero exacto. Evita pintar de
  // rojo un movimiento que el usuario lee como "sin cambio".
  const isFlat = deltaText === FLAT_DELTA;
  const severity = isFlat
    ? "neutral"
    : severityOfDelta(metricDef.direction, deltaAbs);
  const classes = severityClasses(severity);
  const hasDelta = deltaText !== NULL_PLACEHOLDER;
  const windowLabel = formatWindowLabel(window.current);

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col gap-2">
      <header className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium text-slate-600">
          {metricDef.label}
        </h3>
      </header>
      <div className="text-2xl font-semibold tabular-nums text-slate-900">
        {formatMetricValue(metricDef.key, current)}
      </div>
      <div className="flex items-center gap-2 text-sm">
        {hasDelta ? (
          <span
            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium tabular-nums ${classes.pill}`}
            aria-label={`Delta ${deltaText}, ${severityLabel(severity)}, ${windowLabel}`}
          >
            <span aria-hidden="true">{isFlat ? "→" : deltaArrow(deltaAbs)}</span>
            {deltaText}
          </span>
        ) : (
          <span className="text-xs text-slate-400">{NULL_PLACEHOLDER}</span>
        )}
        <span className="text-xs text-slate-500">{windowLabel}</span>
      </div>
      {trendDays && trendDays.length > 0 && (
        <Sparkline
          days={trendDays}
          metricKey={metricDef.key}
          direction={metricDef.direction}
          label={metricDef.label}
        />
      )}
      {children}
    </article>
  );
}
