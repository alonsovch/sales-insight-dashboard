import { describe, expect, it } from "vitest";
import type { DayPoint, MetricKey } from "@/data/types";
import {
  delta,
  getWindow,
  meanWindow,
  medianWindow,
  rateWindow,
  sumWindow,
  weightedAvg,
  winRateWindow,
} from "./window";

const ZERO_METRICS: Record<MetricKey, number | null> = {
  traffic: 0,
  leads_created: 0,
  leads_qualified: 0,
  deals_created: 0,
  deals_won: 0,
  deals_lost: 0,
  avg_response_time_min: null,
  avg_deal_cycle_days: null,
  stale_deals: 0,
  support_tickets_opened: 0,
  support_avg_resolution_hours: null,
};

function makeDays(
  count: number,
  fill: (i: number) => Partial<Record<MetricKey, number | null>>,
): DayPoint[] {
  return Array.from({ length: count }, (_, i) => ({
    date: `2025-01-${String(i + 1).padStart(2, "0")}`,
    metrics: { ...ZERO_METRICS, ...fill(i) },
  }));
}

describe("getWindow", () => {
  const days = makeDays(200, (i) => ({ traffic: i }));

  it("last7 returns the trailing 7 days", () => {
    const w = getWindow(days, "last7");
    expect(w).toHaveLength(7);
    expect(w[0]?.metrics.traffic).toBe(193);
    expect(w[6]?.metrics.traffic).toBe(199);
  });

  it("prev7 returns the 7 days before last7", () => {
    const w = getWindow(days, "prev7");
    expect(w).toHaveLength(7);
    expect(w[0]?.metrics.traffic).toBe(186);
    expect(w[6]?.metrics.traffic).toBe(192);
  });

  it("last30 and prev30 do not overlap", () => {
    const last = getWindow(days, "last30");
    const prev = getWindow(days, "prev30");
    expect(last).toHaveLength(30);
    expect(prev).toHaveLength(30);
    const lastDates = new Set(last.map((d) => d.date));
    for (const d of prev) {
      expect(lastDates.has(d.date)).toBe(false);
    }
  });

  it("last90 and prev90 cover 180 distinct days", () => {
    const last = getWindow(days, "last90");
    const prev = getWindow(days, "prev90");
    const all = new Set([...last, ...prev].map((d) => d.date));
    expect(all.size).toBe(180);
  });
});

describe("sumWindow", () => {
  it("ignores nulls and sums numeric values", () => {
    const w = makeDays(5, (i) => ({
      deals_won: i === 2 ? null : i + 1,
    }));
    expect(sumWindow(w, "deals_won")).toBe(1 + 2 + 4 + 5);
  });

  it("returns 0 when all values are null", () => {
    const w = makeDays(3, () => ({ deals_won: null }));
    expect(sumWindow(w, "deals_won")).toBe(0);
  });
});

describe("meanWindow", () => {
  it("excludes nulls from numerator and denominator", () => {
    const w = makeDays(4, (i) => ({
      avg_response_time_min: i === 0 ? null : i * 10,
    }));
    expect(meanWindow(w, "avg_response_time_min")).toBe((10 + 20 + 30) / 3);
  });

  it("returns null when all values are null", () => {
    const w = makeDays(3, () => ({ avg_response_time_min: null }));
    expect(meanWindow(w, "avg_response_time_min")).toBeNull();
  });
});

describe("medianWindow", () => {
  it("computes median for odd non-null count, ignoring nulls", () => {
    const w = makeDays(5, (i) => ({
      avg_deal_cycle_days: i === 0 || i === 4 ? null : [3, 1, 4][i - 1] ?? null,
    }));
    expect(medianWindow(w, "avg_deal_cycle_days")).toBe(3);
  });

  it("computes median for even non-null count, ignoring nulls", () => {
    const w = makeDays(5, (i) => ({
      avg_deal_cycle_days: i === 0 ? null : [3, 1, 4, 2][i - 1] ?? null,
    }));
    // Sorted non-nulls: [1,2,3,4] → (2+3)/2 = 2.5
    expect(medianWindow(w, "avg_deal_cycle_days")).toBe(2.5);
  });

  it("returns null when all values are null", () => {
    const w = makeDays(3, () => ({ avg_deal_cycle_days: null }));
    expect(medianWindow(w, "avg_deal_cycle_days")).toBeNull();
  });
});

describe("weightedAvg", () => {
  it("weights value by weight key, ignoring null/zero weight rows", () => {
    const w: DayPoint[] = [
      {
        date: "d1",
        metrics: { ...ZERO_METRICS, avg_response_time_min: 10, leads_created: 2 },
      },
      {
        date: "d2",
        metrics: { ...ZERO_METRICS, avg_response_time_min: 20, leads_created: 8 },
      },
      {
        date: "d3",
        metrics: { ...ZERO_METRICS, avg_response_time_min: 999, leads_created: 0 },
      },
      {
        date: "d4",
        metrics: { ...ZERO_METRICS, avg_response_time_min: null, leads_created: 5 },
      },
    ];
    // (10*2 + 20*8) / (2+8) = 18
    expect(weightedAvg(w, "avg_response_time_min", "leads_created")).toBe(18);
  });

  it("returns null when total weight is zero", () => {
    const w = makeDays(2, () => ({ avg_response_time_min: 10, leads_created: 0 }));
    expect(weightedAvg(w, "avg_response_time_min", "leads_created")).toBeNull();
  });
});

describe("rateWindow", () => {
  it("returns sum(num)/sum(den), not mean of daily rates", () => {
    // Daily ratios: 1/10=0.1, 9/10=0.9 — mean 0.5; sum/sum = 10/20 = 0.5 here
    // Use asymmetric to expose mean(mean) bug:
    const w: DayPoint[] = [
      { date: "d1", metrics: { ...ZERO_METRICS, leads_created: 1, traffic: 100 } },
      { date: "d2", metrics: { ...ZERO_METRICS, leads_created: 9, traffic: 10 } },
    ];
    // sum/sum = 10/110 ≈ 0.0909
    // mean of daily rates = (0.01 + 0.9)/2 = 0.455 (wrong)
    expect(rateWindow(w, "leads_created", "traffic")).toBeCloseTo(10 / 110, 6);
  });

  it("returns null on zero denominator", () => {
    const w = makeDays(2, () => ({ leads_created: 5, traffic: 0 }));
    expect(rateWindow(w, "leads_created", "traffic")).toBeNull();
  });
});

describe("winRateWindow", () => {
  it("computes sum(won) / sum(won + lost)", () => {
    const w: DayPoint[] = [
      { date: "d1", metrics: { ...ZERO_METRICS, deals_won: 2, deals_lost: 3 } },
      { date: "d2", metrics: { ...ZERO_METRICS, deals_won: 4, deals_lost: 1 } },
    ];
    expect(winRateWindow(w)).toBe(6 / 10);
  });

  it("returns null when no closes happened", () => {
    const w = makeDays(3, () => ({ deals_won: 0, deals_lost: 0 }));
    expect(winRateWindow(w)).toBeNull();
  });

  it("ignores nulls in won/lost", () => {
    const w: DayPoint[] = [
      { date: "d1", metrics: { ...ZERO_METRICS, deals_won: null, deals_lost: 5 } },
      { date: "d2", metrics: { ...ZERO_METRICS, deals_won: 5, deals_lost: null } },
    ];
    // won=5, lost=5 → 0.5
    expect(winRateWindow(w)).toBe(0.5);
  });
});

describe("delta", () => {
  it("returns abs and pct when both inputs are numeric", () => {
    expect(delta(120, 100)).toEqual({ abs: 20, pct: 20 });
  });

  it("handles negative previous", () => {
    expect(delta(50, 100)).toEqual({ abs: -50, pct: -50 });
  });

  it("returns null pct when previous is zero (no division)", () => {
    expect(delta(10, 0)).toEqual({ abs: 10, pct: null });
  });

  it("returns nulls when either input is null", () => {
    expect(delta(null, 100)).toEqual({ abs: null, pct: null });
    expect(delta(100, null)).toEqual({ abs: null, pct: null });
  });
});
