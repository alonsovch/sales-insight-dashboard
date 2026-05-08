import type {
  Dataset,
  DayPoint,
  Insight,
  InsightKind,
  Severity,
} from "@/data/types";
import { getWindow, medianWindow, sumWindow } from "@/lib/window";
import { allQuietHeadline } from "./headline";
import { dealCycleRule } from "./rules/dealCycle";
import { funnelStepRule } from "./rules/funnelStep";
import { responseTimeRule } from "./rules/responseTime";
import { stalePileRule } from "./rules/stalePile";
import { supportLoadRule } from "./rules/supportLoad";
import { winRateRule } from "./rules/winRate";

type Rule = {
  kind: InsightKind;
  trigger: (days: DayPoint[]) => boolean;
  score: (days: DayPoint[]) => number;
  build: (days: DayPoint[]) => Insight;
};

const RULES: Rule[] = [
  stalePileRule,
  dealCycleRule,
  responseTimeRule,
  winRateRule,
  funnelStepRule,
  supportLoadRule,
];

const SEVERITY_RANK: Record<Severity, number> = {
  high: 3,
  medium: 2,
  positive: 1,
  info: 0,
};

// Why: tiebreaker por accionabilidad cuando severity y score empatan
// (PRD §6: cleanup pipeline > respuesta > funnel > soporte).
const KIND_PRIORITY: Record<InsightKind, number> = {
  stale_pile_growing: 6,
  deal_cycle_lengthening: 5,
  response_time_degraded: 4,
  funnel_step_dropping: 3,
  win_rate_improving: 2,
  support_load_growing: 1,
  all_quiet: 0,
};

const TOP_N = 3;

export function detectInsights(dataset: Dataset): Insight[] {
  const days = dataset.days;
  const fired: Insight[] = [];
  for (const rule of RULES) {
    if (rule.trigger(days)) {
      fired.push(rule.build(days));
    }
  }
  if (fired.length === 0) {
    return [buildAllQuiet(days)];
  }
  fired.sort(compareInsights);
  return fired.slice(0, TOP_N);
}

function compareInsights(a: Insight, b: Insight): number {
  const sev = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
  if (sev !== 0) return sev;
  // Why: scores entre reglas no son comparables (ratios vs días vs pp);
  // dentro de la misma severidad, la accionabilidad (PRD §6) decide.
  const kind = KIND_PRIORITY[b.kind] - KIND_PRIORITY[a.kind];
  if (kind !== 0) return kind;
  return b.score - a.score;
}

function buildAllQuiet(days: DayPoint[]): Insight {
  const last30 = getWindow(days, "last30");
  const prev30 = getWindow(days, "prev30");
  return {
    kind: "all_quiet",
    severity: "info",
    headline: allQuietHeadline(),
    // Why: cuando no hay alerta, mostrar deals_won + deals_lost (sustancia
    // del win rate) y tiempo de respuesta como medida de salud base.
    supportingMetrics: [
      {
        key: "deals_won",
        current: sumWindow(last30, "deals_won"),
        previous: sumWindow(prev30, "deals_won"),
        window: { current: "last30", previous: "prev30" },
      },
      {
        key: "deals_lost",
        current: sumWindow(last30, "deals_lost"),
        previous: sumWindow(prev30, "deals_lost"),
        window: { current: "last30", previous: "prev30" },
      },
      {
        key: "avg_response_time_min",
        current: medianWindow(last30, "avg_response_time_min"),
        previous: medianWindow(prev30, "avg_response_time_min"),
        window: { current: "last30", previous: "prev30" },
      },
    ],
    window: { current: "last30", previous: "prev30" },
    score: 0,
  };
}
