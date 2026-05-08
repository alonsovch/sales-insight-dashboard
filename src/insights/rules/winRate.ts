import type { DayPoint, Insight } from "@/data/types";
import { getWindow, medianWindow, sumWindow, winRateWindow } from "@/lib/window";
import { winRateHeadline } from "../headline";
import type { Rule } from "../detect";

const KIND = "win_rate_improving" as const;
const PP_IMPROVEMENT_THRESHOLD = 0.05;

type Computed = {
  winLast30: number | null;
  winPrev30: number | null;
  wonLast30: number;
  wonPrev30: number;
  lostLast30: number;
  lostPrev30: number;
  cycleLast30: number | null;
  cyclePrev30: number | null;
};

function compute(days: DayPoint[]): Computed {
  const last30 = getWindow(days, "last30");
  const prev30 = getWindow(days, "prev30");
  return {
    winLast30: winRateWindow(last30),
    winPrev30: winRateWindow(prev30),
    wonLast30: sumWindow(last30, "deals_won"),
    wonPrev30: sumWindow(prev30, "deals_won"),
    lostLast30: sumWindow(last30, "deals_lost"),
    lostPrev30: sumWindow(prev30, "deals_lost"),
    cycleLast30: medianWindow(last30, "avg_deal_cycle_days"),
    cyclePrev30: medianWindow(prev30, "avg_deal_cycle_days"),
  };
}

function scoreOf(c: Computed): number {
  if (c.winLast30 == null || c.winPrev30 == null) return 0;
  return (c.winLast30 - c.winPrev30) * 100;
}

function triggered(c: Computed): boolean {
  if (c.winLast30 == null || c.winPrev30 == null) return false;
  return c.winLast30 - c.winPrev30 > PP_IMPROVEMENT_THRESHOLD;
}

function build(c: Computed): Insight {
  return {
    kind: KIND,
    severity: "positive",
    headline: winRateHeadline({
      winRateLast30: c.winLast30 ?? 0,
      ppGain: scoreOf(c),
    }),
    supportingMetrics: [
      {
        key: "deals_won",
        current: c.wonLast30,
        previous: c.wonPrev30,
        window: { current: "last30", previous: "prev30" },
      },
      {
        key: "deals_lost",
        current: c.lostLast30,
        previous: c.lostPrev30,
        window: { current: "last30", previous: "prev30" },
      },
      {
        key: "avg_deal_cycle_days",
        current: c.cycleLast30,
        previous: c.cyclePrev30,
        window: { current: "last30", previous: "prev30" },
      },
    ],
    window: { current: "last30", previous: "prev30" },
    score: scoreOf(c),
  };
}

export const winRateRule: Rule = {
  kind: KIND,
  evaluate(days) {
    const c = compute(days);
    if (!triggered(c)) return { fired: false, insight: null };
    return { fired: true, insight: build(c) };
  },
};
