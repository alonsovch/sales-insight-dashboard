export type DatasetName = "A" | "B" | "C" | "D";

// Why: el ideal es derivar `MetricKey` de `metadata.metrics`, pero eso
// requiere validación runtime. Mantenemos el union hardcodeado y declaramos
// en `loadMetrics.assertDatasetShape` un check explícito que verifica que
// `metadata.metrics.map(m => m.key)` coincide con esta lista. Si añades una
// métrica al JSON, el loader fallará ruidoso hasta que la añadas aquí.
export const METRIC_KEYS = [
  "traffic",
  "leads_created",
  "leads_qualified",
  "deals_created",
  "deals_won",
  "deals_lost",
  "avg_response_time_min",
  "avg_deal_cycle_days",
  "stale_deals",
  "support_tickets_opened",
  "support_avg_resolution_hours",
] as const;

export type MetricKey = (typeof METRIC_KEYS)[number];

export type Direction = "higher_is_better" | "lower_is_better";

export type MetricDef = {
  key: MetricKey;
  label: string;
  unit: string;
  direction: Direction;
  description: string;
};

export type DayPoint = {
  date: string;
  metrics: Record<MetricKey, number | null>;
};

export type Dataset = {
  metadata: {
    start_date: string;
    end_date: string;
    days: number;
    metrics: MetricDef[];
  };
  days: DayPoint[];
};

export type WindowName =
  | "last7"
  | "prev7"
  | "last30"
  | "prev30"
  | "last90"
  | "prev90";

export type Severity = "high" | "medium" | "positive" | "info";

export type InsightKind =
  | "stale_pile_growing"
  | "deal_cycle_lengthening"
  | "response_time_degraded"
  | "funnel_step_dropping"
  | "win_rate_improving"
  | "support_load_growing"
  | "all_quiet";

export type SupportMetric = {
  key: MetricKey;
  current: number | null;
  previous: number | null;
  window: { current: WindowName; previous: WindowName };
};

export type Insight = {
  kind: InsightKind;
  severity: Severity;
  headline: string;
  supportingMetrics: SupportMetric[];
  window: { current: WindowName; previous: WindowName };
  score: number;
};
