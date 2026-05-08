---
name: metric-formatter
description: Reglas de formato y color para cualquier métrica del dataset. Consulta esta skill al renderizar valores, deltas o aplicar colores en cards/charts/tooltips.
---

# Cómo formatear cada métrica

Esta skill captura las reglas de formato que aparecen en `PRD.md §5` y deben respetarse en toda la UI. Si vas a tocar un componente que muestra valores, lee esto primero.

## Valor (sin contexto de delta)

| Métrica | Decimales | Sufijo |
|---|---|---|
| `traffic` | 0 | "" |
| `leads_created`, `leads_qualified`, `deals_*`, `support_tickets_opened` | 0 | "" |
| `avg_response_time_min` | 1 | " min" |
| `avg_deal_cycle_days` | 1 | " d" |
| `stale_deals` | 0 | "" |
| `support_avg_resolution_hours` | 1 | " h" |
| Tasas (win_rate, conversiones del funnel) | 1 | "%" |

Counts grandes (>1000) → usar `Intl.NumberFormat('en-US')` con thousand separator.

## `null` → `—`

Siempre. Nunca `0`, nunca string vacío, nunca "N/A".

## Delta

Formato:

```
±N (±X%)
```

Ej: `+12 (+8.4%)`, `-3.4 min (-9.7%)`.

Para tasas, expresar diferencia en **puntos porcentuales**:

```
±X pp
```

Ej: `+12.0 pp`.

Reglas:
- Signo siempre presente (`+` o `-`).
- Si delta absoluto es 0 (o redondea a 0), mostrar `→ sin cambio`.
- Si valor previo es 0 (división por cero al calcular %), no mostrar `%`, solo el delta absoluto.

## Color por `direction` y signo del delta

```ts
function severityOfDelta(direction: "higher_is_better" | "lower_is_better", delta: number) {
  if (delta === 0) return "neutral";
  const isImprovement = direction === "higher_is_better" ? delta > 0 : delta < 0;
  return isImprovement ? "positive" : "negative";
}
```

Mapeo a Tailwind:

| Severity | Texto | Fondo de pill |
|---|---|---|
| positive | `text-emerald-600` | `bg-emerald-50` |
| negative | `text-rose-600` | `bg-rose-50` |
| neutral | `text-slate-500` | `bg-slate-50` |

**No es solo el color**: agregar ícono (↑ ↓ →) o palabra ("mejora", "empeora", "estable") porque color no debe ser la única señal (a11y).

## Etiqueta de ventana

Toda comparación incluye la ventana:

- "vs últimos 7 días"
- "vs últimos 30 días"
- "vs trimestre anterior" (si se usa last90)

Posición: debajo del valor, color `text-slate-500`, tamaño `text-xs`.

## Errores comunes a evitar

- Mostrar `0` en lugar de `—` al haber `null` (rompe el "no aplica" del dominio).
- Asumir que sumar es bueno. Para `lower_is_better`, `+5%` es alerta, no celebración.
- Mostrar 5 decimales en `avg_response_time_min` (rumor de precisión que no existe).
- Olvidar la unidad: `47.7` sin "d" induce a leerlo como minutos.

## Helper esperado en `src/lib/format.ts`

Firma esperada (referencia, no obligatoria literal):

```ts
function formatMetricValue(metricKey: string, value: number | null, metricDefs: MetricDef[]): string;
function formatDelta(metricKey: string, current: number, previous: number, asPP?: boolean): { text: string; severity: "positive" | "negative" | "neutral" };
```

Implementación concentrada en un archivo. El resto del código consume estos helpers, no formatea inline.
