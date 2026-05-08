import type { Dataset, DatasetName, MetricKey } from "./types";
import { METRIC_KEYS } from "./types";

const DATASET_NAMES: readonly DatasetName[] = ["A", "B", "C", "D"] as const;
const EXPECTED_METRIC_KEYS = new Set<MetricKey>(METRIC_KEYS);

export type DatasetMap = Record<DatasetName, Dataset>;

export async function loadMetrics(): Promise<DatasetMap> {
  const res = await fetch("/metrics.json");
  if (!res.ok) {
    throw new Error(`Failed to fetch /metrics.json: ${res.status} ${res.statusText}`);
  }
  const raw = (await res.json()) as unknown;
  return parseDatasetMap(raw);
}

function parseDatasetMap(raw: unknown): DatasetMap {
  if (raw === null || typeof raw !== "object") {
    throw new Error("metrics.json: expected object at root");
  }
  const obj = raw as Record<string, unknown>;
  const out = {} as DatasetMap;
  for (const name of DATASET_NAMES) {
    const ds = obj[name];
    if (ds === undefined || ds === null) {
      throw new Error(`metrics.json: missing dataset "${name}"`);
    }
    out[name] = assertDatasetShape(ds, name);
  }
  return out;
}

function assertDatasetShape(value: unknown, name: DatasetName): Dataset {
  if (value === null || typeof value !== "object") {
    throw new Error(`metrics.json[${name}]: expected object`);
  }
  const ds = value as { metadata?: unknown; days?: unknown };
  const meta = ds.metadata;
  if (
    meta === null ||
    typeof meta !== "object" ||
    !Array.isArray((meta as { metrics?: unknown }).metrics)
  ) {
    throw new Error(`metrics.json[${name}]: invalid metadata`);
  }
  const metricsArr = (meta as { metrics: unknown[] }).metrics;
  const declaredKeys = new Set<string>();
  for (const m of metricsArr) {
    if (m === null || typeof m !== "object" || typeof (m as { key?: unknown }).key !== "string") {
      throw new Error(`metrics.json[${name}]: metric def missing string key`);
    }
    declaredKeys.add((m as { key: string }).key);
  }
  for (const expected of EXPECTED_METRIC_KEYS) {
    if (!declaredKeys.has(expected)) {
      throw new Error(
        `metrics.json[${name}]: metadata.metrics missing key "${expected}"`,
      );
    }
  }
  for (const declared of declaredKeys) {
    if (!EXPECTED_METRIC_KEYS.has(declared as MetricKey)) {
      throw new Error(
        `metrics.json[${name}]: metadata.metrics has unknown key "${declared}"`,
      );
    }
  }

  if (!Array.isArray(ds.days)) {
    throw new Error(`metrics.json[${name}]: days must be an array`);
  }
  for (let i = 0; i < ds.days.length; i++) {
    const day = ds.days[i];
    if (day === null || typeof day !== "object") {
      throw new Error(`metrics.json[${name}].days[${i}]: expected object`);
    }
    const dayMetrics = (day as { metrics?: unknown }).metrics;
    if (dayMetrics === null || typeof dayMetrics !== "object") {
      throw new Error(`metrics.json[${name}].days[${i}]: missing metrics object`);
    }
    for (const expected of EXPECTED_METRIC_KEYS) {
      if (!(expected in (dayMetrics as Record<string, unknown>))) {
        throw new Error(
          `metrics.json[${name}].days[${i}]: missing metric "${expected}"`,
        );
      }
    }
  }
  return value as Dataset;
}
