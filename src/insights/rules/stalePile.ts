import type { DayPoint, Insight } from "@/data/types";
import { getWindow, meanWindow, medianWindow } from "@/lib/window";
import { stalePileHeadline } from "../headline";

const KIND = "stale_pile_growing" as const;
const STALE_GROWTH_THRESHOLD = 1.3;

type Computed = {
  staleLast7: number | null;
  stalePrev30: number | null;
  cycleLast30: number | null;
  cyclePrev30: number | null;
};

function compute(days: DayPoint[]): Computed {
  const last7 = getWindow(days, "last7");
  const last30 = getWindow(days, "last30");
  const prev30 = getWindow(days, "prev30");
  return {
    staleLast7: meanWindow(last7, "stale_deals"),
    stalePrev30: meanWindow(prev30, "stale_deals"),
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

export const stalePileRule = {
  kind: KIND,
  trigger: (days: DayPoint[]) => triggered(compute(days)),
  score: (days: DayPoint[]) => scoreOf(compute(days)),
  build(days: DayPoint[]): Insight {
    const c = compute(days);
    const cycleDelta =
      c.cycleLast30 != null && c.cyclePrev30 != null
        ? c.cycleLast30 - c.cyclePrev30
        : null;
    return {
      kind: KIND,
      severity: "high",
      headline: stalePileHeadline({
        staleLast7: c.staleLast7 ?? 0,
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
  },
};
