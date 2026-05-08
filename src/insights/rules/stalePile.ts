import type { DayPoint, Insight } from "@/data/types";
import { endOfDayWindow, getWindow, medianWindow } from "@/lib/window";
import { stalePileHeadline } from "../headline";
import type { Rule } from "../detect";

const KIND = "stale_pile_growing" as const;
const STALE_GROWTH_THRESHOLD = 1.3;

type Computed = {
  staleLast7: number | null;
  stalePrev30: number | null;
  cycleLast30: number | null;
  cyclePrev30: number | null;
};

// Why: PRD §5.4 define stale_deals como conteo a fin de día — el "valor de la
// ventana" es el último día con dato, no la media de la ventana. Comparamos
// el cierre de la última semana contra el cierre del periodo de referencia
// (prev30) para detectar si el pile actual creció vs su nivel de hace ~mes.
function compute(days: DayPoint[]): Computed {
  const last7 = getWindow(days, "last7");
  const last30 = getWindow(days, "last30");
  const prev30 = getWindow(days, "prev30");
  return {
    staleLast7: endOfDayWindow(last7, "stale_deals"),
    stalePrev30: endOfDayWindow(prev30, "stale_deals"),
    cycleLast30: medianWindow(last30, "avg_deal_cycle_days"),
    cyclePrev30: medianWindow(prev30, "avg_deal_cycle_days"),
  };
}

function scoreOf(c: Computed): number {
  if (c.staleLast7 == null || c.stalePrev30 == null || c.stalePrev30 <= 0) {
    return 0;
  }
  return c.staleLast7 / c.stalePrev30 - 1;
}

function triggered(c: Computed): boolean {
  if (c.staleLast7 == null || c.stalePrev30 == null || c.stalePrev30 <= 0) {
    return false;
  }
  return c.staleLast7 / c.stalePrev30 > STALE_GROWTH_THRESHOLD;
}

function build(c: Computed): Insight {
  // Why: triggered() garantiza non-null; assert ruidoso si la guarda cambia.
  if (c.staleLast7 == null) {
    throw new Error("stalePileRule.build llamado sin staleLast7");
  }
  const cycleDelta =
    c.cycleLast30 != null && c.cyclePrev30 != null
      ? c.cycleLast30 - c.cyclePrev30
      : null;
  return {
    kind: KIND,
    severity: "high",
    headline: stalePileHeadline({
      staleLast7: c.staleLast7,
      cycleLast30: c.cycleLast30,
      cycleDeltaDays: cycleDelta,
    }),
    supportingMetrics: [
      {
        key: "stale_deals",
        current: c.staleLast7,
        previous: c.stalePrev30,
        window: { current: "last7", previous: "prev30" },
      },
      {
        key: "avg_deal_cycle_days",
        current: c.cycleLast30,
        previous: c.cyclePrev30,
        window: { current: "last30", previous: "prev30" },
      },
    ],
    window: { current: "last7", previous: "prev30" },
    score: scoreOf(c),
  };
}

export const stalePileRule: Rule = {
  kind: KIND,
  evaluate(days) {
    const c = compute(days);
    if (!triggered(c)) return { fired: false, insight: null };
    return { fired: true, insight: build(c) };
  },
};
