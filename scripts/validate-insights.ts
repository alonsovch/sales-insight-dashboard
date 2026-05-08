import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import type { Dataset, DatasetName } from "../src/data/types.ts";
import { detectInsights } from "../src/insights/detect.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const metricsPath = resolve(__dirname, "..", "public", "metrics.json");

const raw = await readFile(metricsPath, "utf-8");
const all = JSON.parse(raw) as Record<DatasetName, Dataset>;

const names: DatasetName[] = ["A", "B", "C", "D"];

for (const name of names) {
  const dataset = all[name];
  console.log(`\n=== Dataset ${name} ===`);
  const insights = detectInsights(dataset);
  insights.forEach((insight, idx) => {
    const tag = idx === 0 ? "HEADLINE" : "support";
    console.log(`[${tag}] ${insight.kind} (severity=${insight.severity}, score=${insight.score.toFixed(3)})`);
    console.log(`         ${insight.headline}`);
    insight.supportingMetrics.forEach((m) => {
      const cur = m.current == null ? "—" : m.current.toFixed(2);
      const prev = m.previous == null ? "—" : m.previous.toFixed(2);
      console.log(`         · ${m.key}: ${cur} (${m.window.current}) vs ${prev} (${m.window.previous})`);
    });
  });
}
