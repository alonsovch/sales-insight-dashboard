import type { ReactNode } from "react";
import type { MetricDef, WindowName } from "@/data/types";
import {
  NULL_PLACEHOLDER,
  formatDelta,
  formatMetricValue,
  formatWindowLabel,
} from "@/lib/format";
import {
  severityClasses,
  severityIcon,
  severityLabel,
  severityOfDelta,
} from "@/lib/severity";

// Why: el subset de WindowName que tiene formato de label propio en `formatWindowLabel`.
export type CurrentWindow = Extract<WindowName, "last7" | "last30" | "last90">;

type Props = {
  metricDef: MetricDef;
  current: number | null;
  previous: number | null;
  window: { current: CurrentWindow; previous: WindowName };
  children?: ReactNode;
};

export function MetricCard({
  metricDef,
  current,
  previous,
  window,
  children,
}: Props) {
  const deltaAbs =
    current != null && previous != null ? current - previous : null;
  const severity = severityOfDelta(metricDef.direction, deltaAbs);
  const classes = severityClasses(severity);
  const deltaText = formatDelta(metricDef.key, current, previous);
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
            <span aria-hidden="true">{severityIcon(severity)}</span>
            {deltaText}
          </span>
        ) : (
          <span className="text-xs text-slate-400">{NULL_PLACEHOLDER}</span>
        )}
        <span className="text-xs text-slate-500">{windowLabel}</span>
      </div>
      {children}
    </article>
  );
}
