import { useMemo } from "react";
import type { Insight, MetricDef, Severity, SupportMetric } from "@/data/types";
import {
  FLAT_DELTA,
  deltaArrow,
  formatDelta,
  formatMetricValue,
} from "@/lib/format";
import {
  severityClasses,
  severityLabel,
  severityOfDelta,
} from "@/lib/severity";

type SeverityTone = {
  container: string;
  rule: string;
  badge: string;
  badgeText: string;
  icon: string;
  word: string;
  liveness: "assertive" | "polite";
};

// Why: cada severity tiene un ícono morfológicamente distinto (no sólo color),
// para que un usuario daltónico pueda diferenciar high de positive sin depender
// del rojo vs verde.
const SEVERITY_TONE: Record<Severity, SeverityTone> = {
  high: {
    container: "bg-rose-50 border-rose-500",
    rule: "border-l-4 border-rose-500",
    badge: "bg-rose-600 text-white",
    badgeText: "text-rose-900",
    icon: "!",
    word: "Crítico",
    liveness: "assertive",
  },
  medium: {
    container: "bg-amber-50 border-amber-500",
    rule: "border-l-4 border-amber-500",
    badge: "bg-amber-500 text-white",
    badgeText: "text-amber-900",
    icon: "◆",
    word: "Atención",
    liveness: "polite",
  },
  positive: {
    container: "bg-emerald-50 border-emerald-500",
    rule: "border-l-4 border-emerald-500",
    badge: "bg-emerald-600 text-white",
    badgeText: "text-emerald-900",
    icon: "★",
    word: "Buena señal",
    liveness: "polite",
  },
  info: {
    container: "bg-slate-50 border-slate-400",
    rule: "border-l-4 border-slate-400",
    badge: "bg-slate-600 text-white",
    badgeText: "text-slate-800",
    icon: "■",
    word: "Día tranquilo",
    liveness: "polite",
  },
};

const WINDOW_LABEL: Record<
  "last7" | "prev7" | "last30" | "prev30" | "last90" | "prev90",
  string
> = {
  last7: "últimos 7 días",
  prev7: "7 días previos",
  last30: "últimos 30 días",
  prev30: "30 días previos",
  last90: "últimos 90 días",
  prev90: "90 días previos",
};

type InsightHeadlineProps = {
  insight: Insight;
  metricDefs: MetricDef[];
};

export default function InsightHeadline({
  insight,
  metricDefs,
}: InsightHeadlineProps) {
  const tone = SEVERITY_TONE[insight.severity];
  const defByKey = useMemo(
    () => new Map(metricDefs.map((m) => [m.key, m])),
    [metricDefs],
  );
  const windowLabel = `${WINDOW_LABEL[insight.window.current]} vs ${WINDOW_LABEL[insight.window.previous]}`;

  return (
    <section
      role="status"
      aria-live={tone.liveness}
      aria-label="Insight prioritario del día"
      className={`rounded-xl border ${tone.container} ${tone.rule} px-6 py-5 shadow-sm`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${tone.badge}`}
        >
          <span aria-hidden="true">{tone.icon}</span>
          <span>{tone.word}</span>
        </span>
        <span className="text-xs uppercase tracking-wide text-slate-500">
          Foco del día · {windowLabel}
        </span>
      </div>

      <h1
        className={`mt-3 text-3xl font-bold leading-snug sm:text-4xl ${tone.badgeText}`}
      >
        {insight.headline}
      </h1>

      {insight.supportingMetrics.length > 0 && (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {insight.supportingMetrics.map((sm) => (
            <SupportingMetricItem
              key={sm.key}
              support={sm}
              metricDef={defByKey.get(sm.key)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function SupportingMetricItem({
  support,
  metricDef,
}: {
  support: SupportMetric;
  metricDef: MetricDef | undefined;
}) {
  if (!metricDef) return null;

  const deltaAbs =
    support.current != null && support.previous != null
      ? support.current - support.previous
      : null;
  const deltaText = formatDelta(support.key, support.current, support.previous);
  const isFlat = deltaText === FLAT_DELTA;
  const deltaSeverity = isFlat
    ? "neutral"
    : severityOfDelta(metricDef.direction, deltaAbs);
  const cls = severityClasses(deltaSeverity);
  const supportWindow = `${WINDOW_LABEL[support.window.current]} vs ${WINDOW_LABEL[support.window.previous]}`;

  return (
    <li className="flex flex-col gap-0.5 rounded-lg bg-white/70 px-3 py-2 ring-1 ring-slate-200">
      <span className="text-xs uppercase tracking-wide text-slate-500">
        {metricDef.label}
      </span>
      <span className="text-base font-semibold text-slate-900">
        {formatMetricValue(support.key, support.current)}
      </span>
      <span
        className={`text-xs font-medium ${cls.text}`}
        aria-label={`Delta ${deltaText} (${severityLabel(deltaSeverity)})`}
      >
        <span aria-hidden="true">{isFlat ? "→" : deltaArrow(deltaAbs)} </span>
        {deltaText}
      </span>
      <span className="text-[11px] text-slate-400">{supportWindow}</span>
    </li>
  );
}
