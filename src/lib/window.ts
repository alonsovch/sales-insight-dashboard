import type { DayPoint, MetricKey, WindowName } from "@/data/types";

const WINDOW_RANGES: Record<WindowName, { start: number; end: number }> = {
  last7: { start: -7, end: 0 },
  prev7: { start: -14, end: -7 },
  last30: { start: -30, end: 0 },
  prev30: { start: -60, end: -30 },
  last90: { start: -90, end: 0 },
  prev90: { start: -180, end: -90 },
};

export function getWindow(days: DayPoint[], name: WindowName): DayPoint[] {
  const { start, end } = WINDOW_RANGES[name];
  return end === 0 ? days.slice(start) : days.slice(start, end);
}

export function sumWindow(window: DayPoint[], key: MetricKey): number {
  let total = 0;
  for (const d of window) {
    const v = d.metrics[key];
    if (v != null) total += v;
  }
  return total;
}

export function meanWindow(window: DayPoint[], key: MetricKey): number | null {
  let total = 0;
  let n = 0;
  for (const d of window) {
    const v = d.metrics[key];
    if (v != null) {
      total += v;
      n += 1;
    }
  }
  return n === 0 ? null : total / n;
}

export function medianWindow(window: DayPoint[], key: MetricKey): number | null {
  const values: number[] = [];
  for (const d of window) {
    const v = d.metrics[key];
    if (v != null) values.push(v);
  }
  if (values.length === 0) return null;
  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  if (values.length % 2 === 1) {
    return values[mid] ?? null;
  }
  const lo = values[mid - 1];
  const hi = values[mid];
  if (lo == null || hi == null) return null;
  return (lo + hi) / 2;
}

export function weightedAvg(
  window: DayPoint[],
  valueKey: MetricKey,
  weightKey: MetricKey,
): number | null {
  let weightedSum = 0;
  let totalWeight = 0;
  for (const d of window) {
    const v = d.metrics[valueKey];
    const w = d.metrics[weightKey];
    if (v == null || w == null || w === 0) continue;
    weightedSum += v * w;
    totalWeight += w;
  }
  return totalWeight === 0 ? null : weightedSum / totalWeight;
}

export function rateWindow(
  window: DayPoint[],
  numKey: MetricKey,
  denKey: MetricKey,
): number | null {
  const num = sumWindow(window, numKey);
  const den = sumWindow(window, denKey);
  return den === 0 ? null : num / den;
}

export function winRateWindow(window: DayPoint[]): number | null {
  const won = sumWindow(window, "deals_won");
  const lost = sumWindow(window, "deals_lost");
  const total = won + lost;
  return total === 0 ? null : won / total;
}

// Why: PRD §5.4 define `stale_deals` como conteo a fin de día. Para una
// ventana, el valor representativo es el último día con dato (no la suma ni
// la media). Centralizado aquí para que MetricsGrid y stalePileRule lean la
// misma semántica.
export function endOfDayWindow(
  window: DayPoint[],
  key: MetricKey,
): number | null {
  for (let i = window.length - 1; i >= 0; i--) {
    const day = window[i];
    const v = day?.metrics[key];
    if (v != null) return v;
  }
  return null;
}

// Why: API pública declarada por la skill `window-comparator` (T05). Los
// componentes calculan abs/pct inline para inyectar el formato; este helper
// existe para consumidores externos (tests, futuras rutas) y para que la
// skill esté completa. No borrar sin actualizar la skill.
export function delta(
  current: number | null,
  previous: number | null,
): { abs: number | null; pct: number | null } {
  if (current == null || previous == null) return { abs: null, pct: null };
  const abs = current - previous;
  const pct = previous === 0 ? null : (abs / previous) * 100;
  return { abs, pct };
}
