import type { DayPoint, MetricKey } from "@/data/types";
import {
  endOfDayWindow,
  medianWindow,
  sumWindow,
  weightedAvg,
} from "@/lib/window";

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

export function aggregateMetric(
  window: DayPoint[],
  key: MetricKey,
): number | null {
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
  return endOfDayWindow(window, key);
}
