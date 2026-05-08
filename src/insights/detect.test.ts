import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import type { Dataset, DatasetName, Insight } from "@/data/types";
import { detectInsights } from "./detect";

// Why: PRD §2.1 declares the expected dominant signal per dataset.
// We load the real metrics.json to verify the detector matches that spec.
const FIXTURE_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "public",
  "metrics.json",
);

let datasets: Record<DatasetName, Dataset>;

beforeAll(() => {
  const raw = fs.readFileSync(FIXTURE_PATH, "utf8");
  datasets = JSON.parse(raw) as Record<DatasetName, Dataset>;
  // Why: fail fast con mensaje claro si el fixture pierde una key — los
  // tests que siguen asumen que las 4 existen y tienen días.
  expect(Object.keys(datasets).sort()).toEqual(["A", "B", "C", "D"]);
  for (const name of ["A", "B", "C", "D"] as const) {
    expect(datasets[name].days.length).toBeGreaterThan(0);
  }
});

function topInsight(name: DatasetName): Insight {
  const insight = detectInsights(datasets[name])[0];
  if (!insight) throw new Error(`No insight produced for dataset ${name}`);
  return insight;
}

describe("detectInsights — PRD §2.1 expected headline per dataset", () => {
  it("dataset A surfaces a growing stale-pipeline alert (high)", () => {
    const top = topInsight("A");
    expect(top.kind).toBe("stale_pile_growing");
    expect(top.severity).toBe("high");
    // Headline mentions stale deals and is in the form of PRD's example
    expect(top.headline).toMatch(/stale/i);
    expect(top.headline).toMatch(/Pipeline/);
  });

  it("dataset B has no alert and falls back to all_quiet (info)", () => {
    const top = topInsight("B");
    expect(top.kind).toBe("all_quiet");
    expect(top.severity).toBe("info");
    expect(top.headline).toMatch(/Sin alertas/i);
  });

  it("dataset C surfaces a win-rate improvement (positive)", () => {
    const top = topInsight("C");
    expect(top.kind).toBe("win_rate_improving");
    expect(top.severity).toBe("positive");
    expect(top.headline).toMatch(/cerrando mejor/i);
    expect(top.headline).toMatch(/win rate/i);
  });

  it("dataset D surfaces degraded response time (high)", () => {
    const top = topInsight("D");
    expect(top.kind).toBe("response_time_degraded");
    expect(top.severity).toBe("high");
    expect(top.headline).toMatch(/Respuesta más lenta/i);
  });
});

describe("detectInsights — output shape invariants", () => {
  it("returns at most 3 insights per dataset", () => {
    for (const name of ["A", "B", "C", "D"] as const) {
      expect(detectInsights(datasets[name]).length).toBeLessThanOrEqual(3);
    }
  });

  it("each insight declares supporting metrics with a window pair", () => {
    for (const name of ["A", "B", "C", "D"] as const) {
      for (const insight of detectInsights(datasets[name])) {
        expect(insight.window.current).toBeDefined();
        expect(insight.window.previous).toBeDefined();
        expect(Array.isArray(insight.supportingMetrics)).toBe(true);
        for (const m of insight.supportingMetrics) {
          // current/previous can be null (e.g., when a metric is null in the
          // window), but the metric key and window pair must always be set
          expect(m.key).toBeTruthy();
          expect(m.window.current).toBeTruthy();
          expect(m.window.previous).toBeTruthy();
        }
      }
    }
  });

  it("when a high-severity alert fires, it ranks above any positive insight", () => {
    // Dataset A and D both have high alerts; their top insight must be 'high'
    expect(topInsight("A").severity).toBe("high");
    expect(topInsight("D").severity).toBe("high");
  });
});
