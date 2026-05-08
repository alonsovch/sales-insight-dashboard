import type { DayPoint, Insight } from "@/data/types";
import { getWindow, sumWindow, weightedAvg } from "@/lib/window";
import { responseTimeHeadline } from "../headline";
import type { Rule } from "../detect";

const KIND = "response_time_degraded" as const;
const RESPONSE_GROWTH_THRESHOLD = 1.2;

type Computed = {
  respLast30: number | null;
  respPrev30: number | null;
  qualLast30: number;
  qualPrev30: number;
};

function compute(days: DayPoint[]): Computed {
  const last30 = getWindow(days, "last30");
  const prev30 = getWindow(days, "prev30");
  return {
    respLast30: weightedAvg(last30, "avg_response_time_min", "leads_created"),
    respPrev30: weightedAvg(prev30, "avg_response_time_min", "leads_created"),
    qualLast30: sumWindow(last30, "leads_qualified"),
    qualPrev30: sumWindow(prev30, "leads_qualified"),
  };
}

function scoreOf(c: Computed): number {
  if (c.respLast30 == null || c.respPrev30 == null || c.respPrev30 <= 0) {
    return 0;
  }
  return c.respLast30 / c.respPrev30 - 1;
}

function triggered(c: Computed): boolean {
  if (c.respLast30 == null || c.respPrev30 == null || c.respPrev30 <= 0) {
    return false;
  }
  return c.respLast30 / c.respPrev30 > RESPONSE_GROWTH_THRESHOLD;
}

function build(c: Computed): Insight {
  return {
    kind: KIND,
    severity: "high",
    headline: responseTimeHeadline({
      responseLast30: c.respLast30 ?? 0,
      pctChange: scoreOf(c) * 100,
    }),
    supportingMetrics: [
      {
        key: "avg_response_time_min",
        current: c.respLast30,
        previous: c.respPrev30,
        window: { current: "last30", previous: "prev30" },
      },
      {
        key: "leads_qualified",
        current: c.qualLast30,
        previous: c.qualPrev30,
        window: { current: "last30", previous: "prev30" },
      },
    ],
    window: { current: "last30", previous: "prev30" },
    score: scoreOf(c),
  };
}

export const responseTimeRule: Rule = {
  kind: KIND,
  evaluate(days) {
    const c = compute(days);
    if (!triggered(c)) return { fired: false, insight: null };
    return { fired: true, insight: build(c) };
  },
};
