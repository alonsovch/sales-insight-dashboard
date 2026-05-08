import type { DayPoint, Insight, MetricKey } from "@/data/types";
import { getWindow, rateWindow, sumWindow } from "@/lib/window";
import { funnelStepHeadline } from "../headline";

const KIND = "funnel_step_dropping" as const;
const PP_DROP_THRESHOLD = 5;

type Step = { num: MetricKey; den: MetricKey; key: string };

const STEPS: Step[] = [
  { num: "leads_created", den: "traffic", key: "leads_created/traffic" },
  {
    num: "leads_qualified",
    den: "leads_created",
    key: "leads_qualified/leads_created",
  },
  {
    num: "deals_created",
    den: "leads_qualified",
    key: "deals_created/leads_qualified",
  },
  { num: "deals_won", den: "deals_created", key: "deals_won/deals_created" },
];

type Drop = {
  step: Step;
  rateLast30: number;
  ratePrev30: number;
  ppDrop: number;
};

type Computed = {
  worst: Drop | null;
  last30: DayPoint[];
  prev30: DayPoint[];
};

function compute(days: DayPoint[]): Computed {
  const last30 = getWindow(days, "last30");
  const prev30 = getWindow(days, "prev30");
  let worst: Drop | null = null;
  for (const step of STEPS) {
    const cur = rateWindow(last30, step.num, step.den);
    const prev = rateWindow(prev30, step.num, step.den);
    if (cur == null || prev == null) continue;
    const ppDrop = (prev - cur) * 100;
    if (ppDrop <= PP_DROP_THRESHOLD) continue;
    if (worst == null || ppDrop > worst.ppDrop) {
      worst = { step, rateLast30: cur, ratePrev30: prev, ppDrop };
    }
  }
  return { worst, last30, prev30 };
}

function scoreOf(c: Computed): number {
  return c.worst?.ppDrop ?? 0;
}

export const funnelStepRule = {
  kind: KIND,
  trigger: (days: DayPoint[]) => compute(days).worst != null,
  score: (days: DayPoint[]) => scoreOf(compute(days)),
  build(days: DayPoint[]): Insight {
    const c = compute(days);
    // Why: detect.ts solo llama build cuando trigger fue true,
    // por lo que worst no puede ser null aquí. Si lo es, falla ruidoso.
    const drop = c.worst;
    if (drop == null) {
      throw new Error("funnelStepRule.build llamado sin step disparador");
    }
    return {
      kind: KIND,
      severity: "medium",
      headline: funnelStepHeadline({
        stepKey: drop.step.key,
        rateLast30: drop.rateLast30,
        ppDrop: drop.ppDrop,
      }),
      supportingMetrics: [
        {
          key: drop.step.num,
          current: sumWindow(c.last30, drop.step.num),
          previous: sumWindow(c.prev30, drop.step.num),
          window: { current: "last30", previous: "prev30" },
        },
        {
          key: drop.step.den,
          current: sumWindow(c.last30, drop.step.den),
          previous: sumWindow(c.prev30, drop.step.den),
          window: { current: "last30", previous: "prev30" },
        },
      ],
      window: { current: "last30", previous: "prev30" },
      score: scoreOf(c),
    };
  },
};
