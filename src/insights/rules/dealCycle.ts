import type { DayPoint, Insight } from "@/data/types";
import { getWindow, medianWindow, sumWindow } from "@/lib/window";
import { dealCycleHeadline } from "../headline";

const KIND = "deal_cycle_lengthening" as const;
const CYCLE_DAY_THRESHOLD = 5;
const SCORE_CAP_DAYS = 20;

type Computed = {
  cycleLast30: number | null;
  cyclePrev30: number | null;
  staleLast30: number | null;
  stalePrev30: number | null;
  wonLast30: number;
  wonPrev30: number;
};

function compute(days: DayPoint[]): Computed {
  const last30 = getWindow(days, "last30");
  const prev30 = getWindow(days, "prev30");
  return {
    cycleLast30: medianWindow(last30, "avg_deal_cycle_days"),
    cyclePrev30: medianWindow(prev30, "avg_deal_cycle_days"),
    staleLast30: medianWindow(last30, "stale_deals"),
    stalePrev30: medianWindow(prev30, "stale_deals"),
    wonLast30: sumWindow(last30, "deals_won"),
    wonPrev30: sumWindow(prev30, "deals_won"),
  };
}

function scoreOf(c: Computed): number {
  if (c.cycleLast30 == null || c.cyclePrev30 == null) return 0;
  return Math.min(c.cycleLast30 - c.cyclePrev30, SCORE_CAP_DAYS);
}

function triggered(c: Computed): boolean {
  if (c.cycleLast30 == null || c.cyclePrev30 == null) return false;
  return c.cycleLast30 - c.cyclePrev30 > CYCLE_DAY_THRESHOLD;
}

export const dealCycleRule = {
  kind: KIND,
  trigger: (days: DayPoint[]) => triggered(compute(days)),
  score: (days: DayPoint[]) => scoreOf(compute(days)),
  build(days: DayPoint[]): Insight {
    const c = compute(days);
    const delta =
      c.cycleLast30 != null && c.cyclePrev30 != null
        ? c.cycleLast30 - c.cyclePrev30
        : 0;
    return {
      kind: KIND,
      severity: "high",
      headline: dealCycleHeadline({
        cycleLast30: c.cycleLast30 ?? 0,
        cycleDeltaDays: delta,
      }),
      supportingMetrics: [
        {
          key: "avg_deal_cycle_days",
          current: c.cycleLast30,
          previous: c.cyclePrev30,
          window: { current: "last30", previous: "prev30" },
        },
        {
          key: "stale_deals",
          current: c.staleLast30,
          previous: c.stalePrev30,
          window: { current: "last30", previous: "prev30" },
        },
        {
          key: "deals_won",
          current: c.wonLast30,
          previous: c.wonPrev30,
          window: { current: "last30", previous: "prev30" },
        },
      ],
      window: { current: "last30", previous: "prev30" },
      score: scoreOf(c),
    };
  },
};
