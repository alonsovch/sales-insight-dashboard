const FUNNEL_STEP_LABEL: Record<string, string> = {
  "leads_created/traffic": "tráfico → leads",
  "leads_qualified/leads_created": "leads → calificados",
  "deals_created/leads_qualified": "calificados → deals",
  "deals_won/deals_created": "deals → ganados",
};

export function stalePileHeadline(input: {
  staleLast7: number;
  cycleLast30: number | null;
  cycleDeltaDays: number | null;
}): string {
  const stale = Math.round(input.staleLast7);
  if (input.cycleLast30 == null || input.cycleDeltaDays == null) {
    return `Pipeline congestionándose: ${stale} deals stale en los últimos 7 días`;
  }
  const cycle = Math.round(input.cycleLast30);
  const cycleDelta = formatDays(input.cycleDeltaDays);
  return `Pipeline congestionándose: ${stale} deals stale, ciclo en ${cycle}d (${cycleDelta})`;
}

export function dealCycleHeadline(input: {
  cycleLast30: number;
  cycleDeltaDays: number;
}): string {
  const cycle = Math.round(input.cycleLast30);
  const delta = formatDays(input.cycleDeltaDays);
  return `Ciclo de deals subió a ${cycle}d (${delta} vs mes pasado)`;
}

export function responseTimeHeadline(input: {
  responseLast30: number;
  pctChange: number;
}): string {
  const minutes = formatMinutes(input.responseLast30);
  const pct = formatSignedPct(input.pctChange);
  return `Respuesta más lenta: ${minutes} min en promedio (${pct} vs mes pasado) — tumba conversión`;
}

export function funnelStepHeadline(input: {
  stepKey: string;
  rateLast30: number;
  ppDrop: number;
}): string {
  const label = FUNNEL_STEP_LABEL[input.stepKey] ?? input.stepKey;
  const rate = `${(input.rateLast30 * 100).toFixed(1)}%`;
  const drop = `-${input.ppDrop.toFixed(1)}pp`;
  return `Conversión ${label} cayó a ${rate} (${drop} vs mes pasado)`;
}

export function winRateHeadline(input: {
  winRateLast30: number;
  ppGain: number;
}): string {
  const rate = `${(input.winRateLast30 * 100).toFixed(1)}%`;
  const gain = `+${input.ppGain.toFixed(1)}pp`;
  return `Estás cerrando mejor: win rate ${rate} (${gain}) — replica lo que cambió`;
}

export function supportLoadHeadline(input: {
  ticketsLast30: number;
  pctChange: number;
}): string {
  const tickets = Math.round(input.ticketsLast30);
  const pct = formatSignedPct(input.pctChange);
  return `Soporte: ${tickets} tickets nuevos este mes (${pct} vs mes pasado)`;
}

export function allQuietHeadline(): string {
  return "Sin alertas: día tranquilo";
}

function formatDays(days: number): string {
  const sign = days > 0 ? "+" : days < 0 ? "-" : "";
  return `${sign}${Math.abs(days).toFixed(0)}d`;
}

function formatMinutes(value: number): string {
  return value.toFixed(value < 10 ? 1 : 0);
}

function formatSignedPct(pct: number): string {
  const sign = pct > 0 ? "+" : pct < 0 ? "-" : "";
  return `${sign}${Math.abs(pct).toFixed(0)}%`;
}
