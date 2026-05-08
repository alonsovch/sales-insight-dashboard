import type { DayPoint, MetricKey, WindowName } from "@/data/types";
import {
  FLAT_DELTA,
  NULL_PLACEHOLDER,
  deltaArrow,
  formatRate,
  formatRateDelta,
} from "@/lib/format";
import { severityClasses, severityOfDelta } from "@/lib/severity";
import { getWindow, rateWindow, sumWindow } from "@/lib/window";

type FunnelStep = {
  label: string;
  countKey: MetricKey;
  rate?: { num: MetricKey; den: MetricKey };
};

const NUMBER_FMT = new Intl.NumberFormat("en-US");

// Why: el funnel sigue un orden fijo por definición de dominio (PRD §4.3).
// No deriva de metadata.metrics porque las tasas de conversión no son MetricDefs propias.
const STEPS: FunnelStep[] = [
  { label: "Tráfico", countKey: "traffic" },
  {
    label: "Leads",
    countKey: "leads_created",
    rate: { num: "leads_created", den: "traffic" },
  },
  {
    label: "Calificados",
    countKey: "leads_qualified",
    rate: { num: "leads_qualified", den: "leads_created" },
  },
  {
    label: "Deals",
    countKey: "deals_created",
    rate: { num: "deals_created", den: "leads_qualified" },
  },
  {
    label: "Ganados",
    countKey: "deals_won",
    rate: { num: "deals_won", den: "deals_created" },
  },
];

type Props = {
  days: DayPoint[];
  window: { current: WindowName; previous: WindowName };
  windowLabel: string;
};

function hasAnyValue(days: DayPoint[], key: MetricKey): boolean {
  for (const d of days) if (d.metrics[key] != null) return true;
  return false;
}

export function Funnel({ days, window, windowLabel }: Props) {
  const currentDays = getWindow(days, window.current);
  const previousDays = getWindow(days, window.previous);
  const trafficCount = sumWindow(currentDays, "traffic");

  return (
    <section
      className="rounded-lg border border-slate-200 bg-white p-4"
      aria-label={`Funnel de conversión, ${windowLabel}`}
    >
      <header className="flex items-baseline justify-between gap-2 mb-3">
        <h2 className="text-sm font-medium text-slate-700">
          Funnel de conversión
        </h2>
        <span className="text-xs text-slate-500">{windowLabel}</span>
      </header>
      <ol className="flex flex-col gap-2">
        {STEPS.map((step) => {
          const stepHasData = hasAnyValue(currentDays, step.countKey);
          const count = stepHasData ? sumWindow(currentDays, step.countKey) : null;
          const widthPct =
            count != null && trafficCount > 0
              ? Math.min((count / trafficCount) * 100, 100)
              : 0;

          let rateText = "";
          let deltaText = "";
          let deltaAbs: number | null = null;
          let deltaSeverity: "positive" | "neutral" | "negative" = "neutral";

          if (step.rate) {
            const current = rateWindow(currentDays, step.rate.num, step.rate.den);
            const previous = rateWindow(
              previousDays,
              step.rate.num,
              step.rate.den,
            );
            rateText = formatRate(current);
            deltaText = formatRateDelta(current, previous);
            deltaAbs =
              current != null && previous != null ? current - previous : null;
            // Why: cuando el delta redondea a cero (FLAT_DELTA) tratamos el paso
            // como neutro; un -0.1pp en una tasa de 2% es ruido, no alerta.
            // Las tasas del funnel son higher_is_better por definición.
            deltaSeverity =
              deltaText === FLAT_DELTA
                ? "neutral"
                : severityOfDelta("higher_is_better", deltaAbs);
          }

          const isFlat = deltaText === FLAT_DELTA;
          const classes = severityClasses(deltaSeverity);
          const hasDelta = !!step.rate && deltaText !== NULL_PLACEHOLDER;

          return (
            <li key={step.countKey} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-slate-700">{step.label}</span>
                <span className="tabular-nums text-slate-900 font-medium">
                  {count == null
                    ? NULL_PLACEHOLDER
                    : NUMBER_FMT.format(Math.round(count))}
                </span>
              </div>
              <div
                className="h-2 w-full rounded bg-slate-100 overflow-hidden"
                role="presentation"
              >
                {count != null && (
                  <div
                    className="h-full bg-slate-700 rounded"
                    style={{ width: `${Math.max(widthPct, 0.5)}%` }}
                  />
                )}
              </div>
              {step.rate && (
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-slate-500">
                    Conversión: <span className="tabular-nums">{rateText}</span>
                  </span>
                  {hasDelta && (
                    <span
                      className={`inline-flex items-center gap-1 tabular-nums font-medium ${classes.text}`}
                    >
                      <span aria-hidden="true">
                        {isFlat ? "→" : deltaArrow(deltaAbs)}
                      </span>
                      {deltaText}
                    </span>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
