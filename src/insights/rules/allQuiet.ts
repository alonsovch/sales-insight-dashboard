import type { DayPoint, Insight } from "@/data/types";
import { getWindow, medianWindow, sumWindow } from "@/lib/window";
import { allQuietHeadline } from "../headline";

const KIND = "all_quiet" as const;

export function buildAllQuiet(days: DayPoint[]): Insight {
  const last30 = getWindow(days, "last30");
  const prev30 = getWindow(days, "prev30");
  return {
    kind: KIND,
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
