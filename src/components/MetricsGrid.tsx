import type { Dataset, DayPoint, MetricKey } from "@/data/types";
import {
  getWindow,
  medianWindow,
  sumWindow,
  weightedAvg,
} from "@/lib/window";
import type { CurrentWindow } from "@/components/MetricCard";
import { MetricCard } from "@/components/MetricCard";

type AggKind = "sum" | "weighted" | "endOfDay";

// Why: PRD §5.4 fija qué agregación corresponde a cada métrica.
// "sum" para conteos diarios, "weighted" para promedios diarios (con peso por
// la métrica subyacente, fallback a mediana), "endOfDay" para conteos a fin de
// día (stale_deals: el último valor no nulo de la ventana).
const AGGREGATION: Record<MetricKey, { kind: AggKind; weight?: MetricKey }> = {
  traffic: { kind: "sum" },
  leads_created: { kind: "sum" },
  leads_qualified: { kind: "sum" },
  deals_created: { kind: "sum" },
  deals_won: { kind: "sum" },
  deals_lost: { kind: "sum" },
  support_tickets_opened: { kind: "sum" },
  avg_response_time_min: { kind: "weighted", weight: "leads_created" },
  avg_deal_cycle_days: { kind: "weighted", weight: "deals_created" },
  support_avg_resolution_hours: {
    kind: "weighted",
    weight: "support_tickets_opened",
  },
  stale_deals: { kind: "endOfDay" },
};

const PREV_OF: Record<CurrentWindow, "prev7" | "prev30" | "prev90"> = {
  last7: "prev7",
  last30: "prev30",
  last90: "prev90",
};

function aggregateMetric(window: DayPoint[], key: MetricKey): number | null {
  if (window.length === 0) return null;
  const cfg = AGGREGATION[key];
  if (cfg.kind === "sum") {
    // Why: sumWindow devuelve 0 si todos los días son null, lo que viola
    // "null ≠ 0" del PRD §5.2. Forzamos null cuando no hay ningún valor.
    const hasData = window.some((d) => d.metrics[key] != null);
    return hasData ? sumWindow(window, key) : null;
  }
  if (cfg.kind === "weighted") {
    const weighted = cfg.weight ? weightedAvg(window, key, cfg.weight) : null;
    return weighted ?? medianWindow(window, key);
  }
  for (let i = window.length - 1; i >= 0; i--) {
    const day = window[i];
    const v = day?.metrics[key];
    if (v != null) return v;
  }
  return null;
}

type MetricsGridProps = {
  dataset: Dataset;
  excludeKeys?: ReadonlySet<MetricKey>;
  window?: CurrentWindow;
};

export default function MetricsGrid({
  dataset,
  excludeKeys,
  window: windowName = "last30",
}: MetricsGridProps) {
  const skip = excludeKeys ?? new Set<MetricKey>();
  const visibleDefs = dataset.metadata.metrics.filter((m) => !skip.has(m.key));
  if (visibleDefs.length === 0) return null;

  const previousName = PREV_OF[windowName];
  const currentWin = getWindow(dataset.days, windowName);
  const previousWin = getWindow(dataset.days, previousName);

  return (
    <section aria-labelledby="metrics-grid-heading" className="mt-2">
      <h2
        id="metrics-grid-heading"
        className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
      >
        Resto de métricas
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleDefs.map((def) => (
          <MetricCard
            key={def.key}
            metricDef={def}
            current={aggregateMetric(currentWin, def.key)}
            previous={aggregateMetric(previousWin, def.key)}
            window={{ current: windowName, previous: previousName }}
          />
        ))}
      </div>
    </section>
  );
}
