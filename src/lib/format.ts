import type { MetricKey, WindowName } from "@/data/types";

const FORMAT_BY_KEY: Record<MetricKey, { decimals: number; suffix: string }> = {
  traffic: { decimals: 0, suffix: "" },
  leads_created: { decimals: 0, suffix: "" },
  leads_qualified: { decimals: 0, suffix: "" },
  deals_created: { decimals: 0, suffix: "" },
  deals_won: { decimals: 0, suffix: "" },
  deals_lost: { decimals: 0, suffix: "" },
  avg_response_time_min: { decimals: 1, suffix: " min" },
  avg_deal_cycle_days: { decimals: 1, suffix: " d" },
  stale_deals: { decimals: 0, suffix: "" },
  support_tickets_opened: { decimals: 0, suffix: "" },
  support_avg_resolution_hours: { decimals: 1, suffix: " h" },
};

export const NUMBER_FMT = new Intl.NumberFormat("en-US");

export const NULL_PLACEHOLDER = "—";
export const FLAT_DELTA = "sin cambio";

export function formatMetricValue(
  metricKey: MetricKey,
  value: number | null,
): string {
  if (value == null) return NULL_PLACEHOLDER;
  const { decimals, suffix } = FORMAT_BY_KEY[metricKey];
  return formatNumber(value, decimals) + suffix;
}

export function formatRate(value: number | null): string {
  if (value == null) return NULL_PLACEHOLDER;
  return `${(value * 100).toFixed(1)}%`;
}

export function formatDelta(
  metricKey: MetricKey,
  current: number | null,
  previous: number | null,
): string {
  if (current == null || previous == null) return NULL_PLACEHOLDER;
  const abs = current - previous;
  const { decimals, suffix } = FORMAT_BY_KEY[metricKey];
  const absText = formatSigned(abs, decimals) + suffix;
  if (roundsToZero(abs, decimals)) return FLAT_DELTA;
  if (previous === 0) return absText;
  const pct = (abs / previous) * 100;
  return `${absText} (${formatSigned(pct, 1)}%)`;
}

export function formatRateDelta(
  current: number | null,
  previous: number | null,
): string {
  if (current == null || previous == null) return NULL_PLACEHOLDER;
  const pp = (current - previous) * 100;
  if (roundsToZero(pp, 1)) return FLAT_DELTA;
  return `${formatSigned(pp, 1)} pp`;
}

// Why: el ícono refleja la dirección algebraica del delta (sube/baja/igual).
// El color sigue rigiendo la severidad (mejora/empeora) según `direction`.
// Mostrar "↑ +34" en rojo es legible; "↓ +34" rojo confunde.
export function deltaArrow(delta: number | null): "↑" | "↓" | "→" {
  if (delta == null || delta === 0) return "→";
  return delta > 0 ? "↑" : "↓";
}

const WINDOW_PHRASE: Record<WindowName, string> = {
  last7: "últimos 7 días",
  prev7: "7 días previos",
  last30: "últimos 30 días",
  prev30: "30 días previos",
  last90: "últimos 90 días",
  prev90: "90 días previos",
};

// Why: el delta YA es la comparación lastN vs prevN. La versión "vs últimos N días"
// se leía como "valor actual contra los últimos N días" y confundía al usuario
// (BUG-03 de T20). La forma abreviada deja explícito el "previos" sin romper layout
// junto al pill del delta.
export function formatWindowLabel(
  current: "last7" | "last30" | "last90",
): string {
  switch (current) {
    case "last7":
      return "vs 7 d previos";
    case "last30":
      return "vs 30 d previos";
    case "last90":
      return "vs 90 d previos";
  }
}

export function formatWindowPair(
  current: WindowName,
  previous: WindowName,
): string {
  return `${WINDOW_PHRASE[current]} vs ${WINDOW_PHRASE[previous]}`;
}

function formatNumber(value: number, decimals: number): string {
  if (decimals === 0 && Math.abs(value) >= 1000) {
    return NUMBER_FMT.format(Math.round(value));
  }
  return value.toFixed(decimals);
}

function formatSigned(value: number, decimals: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return sign + formatNumber(Math.abs(value), decimals);
}

function roundsToZero(value: number, decimals: number): boolean {
  const factor = 10 ** decimals;
  return Math.round(value * factor) === 0;
}
