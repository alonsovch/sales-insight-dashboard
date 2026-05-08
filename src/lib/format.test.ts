import { describe, expect, it } from "vitest";
import {
  FLAT_DELTA,
  NULL_PLACEHOLDER,
  deltaArrow,
  formatDelta,
  formatMetricValue,
  formatRate,
  formatRateDelta,
  formatWindowLabel,
} from "./format";

describe("formatMetricValue", () => {
  it("renders null as the placeholder, never as 0", () => {
    expect(formatMetricValue("avg_response_time_min", null)).toBe(NULL_PLACEHOLDER);
    expect(formatMetricValue("traffic", null)).toBe(NULL_PLACEHOLDER);
  });

  it("integer counts use no decimals and thousand separators", () => {
    expect(formatMetricValue("traffic", 1234)).toBe("1,234");
    expect(formatMetricValue("traffic", 50)).toBe("50");
    expect(formatMetricValue("deals_won", 12)).toBe("12");
  });

  it("avg_response_time_min uses 1 decimal and ' min' suffix", () => {
    expect(formatMetricValue("avg_response_time_min", 33.456)).toBe("33.5 min");
  });

  it("avg_deal_cycle_days uses 1 decimal and ' d' suffix", () => {
    expect(formatMetricValue("avg_deal_cycle_days", 47.2)).toBe("47.2 d");
  });

  it("support_avg_resolution_hours uses 1 decimal and ' h' suffix", () => {
    expect(formatMetricValue("support_avg_resolution_hours", 8)).toBe("8.0 h");
  });
});

describe("formatRate", () => {
  it("renders null as placeholder", () => {
    expect(formatRate(null)).toBe(NULL_PLACEHOLDER);
  });

  it("renders a fraction as a percentage with 1 decimal", () => {
    expect(formatRate(0.273)).toBe("27.3%");
    expect(formatRate(0.4)).toBe("40.0%");
  });
});

describe("formatDelta", () => {
  it("returns the placeholder when either side is null", () => {
    expect(formatDelta("traffic", null, 100)).toBe(NULL_PLACEHOLDER);
    expect(formatDelta("traffic", 100, null)).toBe(NULL_PLACEHOLDER);
  });

  it("includes sign and percent for non-zero deltas", () => {
    expect(formatDelta("traffic", 1500, 1000)).toBe("+500 (+50.0%)");
    expect(formatDelta("deals_won", 8, 10)).toBe("-2 (-20.0%)");
  });

  it("collapses to flat when the change rounds to zero at the metric's precision", () => {
    // avg_response_time_min has 1 decimal; 0.04 rounds to 0.0
    expect(formatDelta("avg_response_time_min", 33.04, 33)).toBe(FLAT_DELTA);
    // traffic has 0 decimals; +0.4 rounds to 0
    expect(formatDelta("traffic", 100.4, 100)).toBe(FLAT_DELTA);
  });

  it("omits percent when previous is zero (no division by zero)", () => {
    expect(formatDelta("deals_won", 4, 0)).toBe("+4");
  });

  it("respects unit suffix in the absolute delta", () => {
    expect(formatDelta("avg_deal_cycle_days", 47, 40)).toBe("+7.0 d (+17.5%)");
  });
});

describe("formatRateDelta", () => {
  it("returns the placeholder when either side is null", () => {
    expect(formatRateDelta(null, 0.3)).toBe(NULL_PLACEHOLDER);
    expect(formatRateDelta(0.3, null)).toBe(NULL_PLACEHOLDER);
  });

  it("renders rate change in pp with sign and 1 decimal", () => {
    expect(formatRateDelta(0.4, 0.28)).toBe("+12.0 pp");
    expect(formatRateDelta(0.25, 0.3)).toBe("-5.0 pp");
  });

  it("collapses to flat when the change rounds to 0.0 pp", () => {
    expect(formatRateDelta(0.30001, 0.3)).toBe(FLAT_DELTA);
  });
});

describe("deltaArrow", () => {
  it("→ for null and zero", () => {
    expect(deltaArrow(null)).toBe("→");
    expect(deltaArrow(0)).toBe("→");
  });

  it("↑ for positive, ↓ for negative", () => {
    expect(deltaArrow(0.1)).toBe("↑");
    expect(deltaArrow(-0.1)).toBe("↓");
  });
});

describe("formatWindowLabel", () => {
  it("maps each declared window to a Spanish label", () => {
    expect(formatWindowLabel("last7")).toBe("vs últimos 7 días");
    expect(formatWindowLabel("last30")).toBe("vs últimos 30 días");
    expect(formatWindowLabel("last90")).toBe("vs trimestre anterior");
  });
});
