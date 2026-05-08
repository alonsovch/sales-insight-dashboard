---
name: window-comparator
description: Reglas para comparar ventanas temporales (last7 vs prev7, last30 vs prev30, etc.) y calcular deltas y agregaciones. Consulta esta skill al escribir/modificar utilidades de cómputo en src/lib/.
---

# Comparación de ventanas y agregaciones

Esta skill define cómo agregar valores en una ventana temporal y cómo comparar ventanas entre sí. Las reglas aquí provienen de `PRD.md §5.3` y `§5.4`.

## Ventanas estándar

Dado que cada dataset tiene 365 días (`days[]` ordenado por fecha asc):

| Ventana | Slice |
|---|---|
| last7 | `days.slice(-7)` |
| prev7 | `days.slice(-14, -7)` |
| last30 | `days.slice(-30)` |
| prev30 | `days.slice(-60, -30)` |
| last90 | `days.slice(-90)` |
| prev90 | `days.slice(-180, -90)` |

Si el usuario pide ventanas custom, declarar el rango exacto en el output. **Nunca** comparar `last30 vs prev7` (asimétrico) sin justificarlo.

## Agregación según tipo de métrica

Cada métrica tiene un comportamiento de agregación distinto. Conoce el tipo antes de operar.

### Sumas (counts del día)
- `traffic`, `leads_created`, `leads_qualified`, `deals_created`, `deals_won`, `deals_lost`, `support_tickets_opened`.
- Agregar con `sum`, ignorando `null`.

```ts
function sumWindow(window: DayPoint[], key: string): number {
  return window.reduce((acc, d) => acc + (d.metrics[key] ?? 0), 0);
}
```

Cuidado: ese `?? 0` es seguro **sólo** porque sumar omitiendo nulls da el mismo resultado que sumar nulls como 0. Para promedios NO sirve.

### Tasas / ratios

- **Win rate** = `sum(deals_won) / sum(deals_won + deals_lost)` sobre la ventana.
- **Funnel rates**: cada paso es `sum(numerator) / sum(denominator)`.

**Prohibido**: promediar ratios diarios. `mean(daily_win_rate)` produce números equivocados cuando los volúmenes diarios varían.

```ts
// ✅
function winRateWindow(window: DayPoint[]): number | null {
  const won = sumWindow(window, "deals_won");
  const lost = sumWindow(window, "deals_lost");
  const total = won + lost;
  return total === 0 ? null : won / total;
}

// ❌ NO
// const dailyRates = window.map(d => d.deals_won / (d.deals_won + d.deals_lost));
// const avg = mean(dailyRates);
```

### Promedios diarios (`avg_*`)

`avg_response_time_min`, `avg_deal_cycle_days`, `support_avg_resolution_hours`.

Estos son **promedios reportados a nivel de día**. Para agregar en ventana:

1. **Preferido — promedio ponderado** por la métrica subyacente:
   - `avg_response_time_min` ponderar por `leads_created` del día.
   - `avg_deal_cycle_days` ponderar por `deals_won + deals_lost` (los que cerraron).
   - `support_avg_resolution_hours` ponderar por `support_tickets_opened`.

2. **Aceptable — mediana** si la ponderación no aplica claramente.

3. **Prohibido — `mean(mean)` simple**, salvo con un `// Why:` que explique por qué es aceptable.

```ts
function weightedAvg(window: DayPoint[], valueKey: string, weightKey: string): number | null {
  let totalWeight = 0;
  let weightedSum = 0;
  for (const d of window) {
    const v = d.metrics[valueKey];
    const w = d.metrics[weightKey];
    if (v == null || w == null || w === 0) continue;
    weightedSum += v * w;
    totalWeight += w;
  }
  return totalWeight === 0 ? null : weightedSum / totalWeight;
}
```

### Conteos a fin de día (`stale_deals`)

Es un snapshot diario. Para una "ventana", típicamente:
- Mostrar el **último valor** (último día de la ventana).
- O mostrar **promedio** (`mean`) explícito si quieres tendencia.

**Nunca** sumar `stale_deals` a través de días — son el mismo deal contado varias veces.

## Cálculo de delta

```ts
function delta(current: number | null, previous: number | null) {
  if (current == null || previous == null) return { abs: null, pct: null };
  const abs = current - previous;
  const pct = previous === 0 ? null : (abs / previous) * 100;
  return { abs, pct };
}
```

Para tasas (win_rate, funnel rates), preferir delta en **puntos porcentuales** sobre el delta porcentual.

## Manejo de `null`

- En `sum`: omitir.
- En `avg`/ponderado: omitir antes de sumar; `n` cuenta no nulos.
- En `delta`: si current o previous es `null`, no se calcula delta.
- En render: `—`.

## Estructura sugerida en `src/lib/window.ts`

```ts
export type WindowName = "last7" | "prev7" | "last30" | "prev30" | "last90" | "prev90";

export function getWindow(days: DayPoint[], name: WindowName): DayPoint[];
export function sumWindow(window: DayPoint[], key: string): number;
export function meanWindow(window: DayPoint[], key: string): number | null;       // ignora nulls
export function medianWindow(window: DayPoint[], key: string): number | null;
export function weightedAvg(window: DayPoint[], valueKey: string, weightKey: string): number | null;
export function rateWindow(window: DayPoint[], numKey: string, denKey: string): number | null; // sum/sum
export function winRateWindow(window: DayPoint[]): number | null;
export function delta(current: number | null, previous: number | null): { abs: number | null; pct: number | null };
```

Cualquier cómputo nuevo en componentes debe consumir estos helpers, no recalcular.
