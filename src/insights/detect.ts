import type {
  Dataset,
  DayPoint,
  Insight,
  InsightKind,
  Severity,
} from "@/data/types";
import { buildAllQuiet } from "./rules/allQuiet";
import { dealCycleRule } from "./rules/dealCycle";
import { funnelStepRule } from "./rules/funnelStep";
import { responseTimeRule } from "./rules/responseTime";
import { stalePileRule } from "./rules/stalePile";
import { supportLoadRule } from "./rules/supportLoad";
import { winRateRule } from "./rules/winRate";

// Why: las reglas exponen `evaluate(days)` que computa la ventana UNA vez y
// devuelve `{ fired, insight }`. El score real (comparable dentro de la misma
// regla) vive en `Insight.score`; entre reglas no se comparan scores directos
// (ratios vs días vs pp) — el orden lo decide severity → kind priority.
export type Rule = {
  kind: InsightKind;
  evaluate: (days: DayPoint[]) => { fired: boolean; insight: Insight | null };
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
    const result = rule.evaluate(days);
    if (result.fired && result.insight) {
      fired.push(result.insight);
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
