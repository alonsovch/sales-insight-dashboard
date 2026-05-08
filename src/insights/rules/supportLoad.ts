import type { DayPoint, Insight } from "@/data/types";
import { getWindow, medianWindow, sumWindow } from "@/lib/window";
import { supportLoadHeadline } from "../headline";
import type { Rule } from "../detect";

const KIND = "support_load_growing" as const;
const TICKET_GROWTH_THRESHOLD = 1.5;

type Computed = {
  ticketsLast30: number;
  ticketsPrev30: number;
  resolutionLast30: number | null;
  resolutionPrev30: number | null;
};

function compute(days: DayPoint[]): Computed {
  const last30 = getWindow(days, "last30");
  const prev30 = getWindow(days, "prev30");
  return {
    ticketsLast30: sumWindow(last30, "support_tickets_opened"),
    ticketsPrev30: sumWindow(prev30, "support_tickets_opened"),
    resolutionLast30: medianWindow(last30, "support_avg_resolution_hours"),
    resolutionPrev30: medianWindow(prev30, "support_avg_resolution_hours"),
  };
}

function scoreOf(c: Computed): number {
  if (c.ticketsPrev30 <= 0) return 0;
  return c.ticketsLast30 / c.ticketsPrev30 - 1;
}

function triggered(c: Computed): boolean {
  if (c.ticketsPrev30 <= 0) return false;
  return c.ticketsLast30 / c.ticketsPrev30 > TICKET_GROWTH_THRESHOLD;
}

function build(c: Computed): Insight {
  return {
    kind: KIND,
    severity: "medium",
    headline: supportLoadHeadline({
      ticketsLast30: c.ticketsLast30,
      pctChange: scoreOf(c) * 100,
    }),
    supportingMetrics: [
      {
        key: "support_tickets_opened",
        current: c.ticketsLast30,
        previous: c.ticketsPrev30,
        window: { current: "last30", previous: "prev30" },
      },
      {
        key: "support_avg_resolution_hours",
        current: c.resolutionLast30,
        previous: c.resolutionPrev30,
        window: { current: "last30", previous: "prev30" },
      },
    ],
    window: { current: "last30", previous: "prev30" },
    score: scoreOf(c),
  };
}

export const supportLoadRule: Rule = {
  kind: KIND,
  evaluate(days) {
    const c = compute(days);
    if (!triggered(c)) return { fired: false, insight: null };
    return { fired: true, insight: build(c) };
  },
};
