import type { Dataset, DatasetName } from "./types";

const DATASET_NAMES: readonly DatasetName[] = ["A", "B", "C", "D"] as const;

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
  if (!Array.isArray(ds.days)) {
    throw new Error(`metrics.json[${name}]: days must be an array`);
  }
  return value as Dataset;
}
