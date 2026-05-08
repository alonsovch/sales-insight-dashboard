---
name: insight-rules
description: Umbrales y reglas para clasificar y priorizar insights detectados en un dataset. Consulta esta skill al implementar o ajustar src/insights/detect.ts.
---

# Reglas y umbrales del detector de insights

Esta skill encapsula las reglas y umbrales que viven en `src/insights/`. Si vas a tocar la lógica de detección, lee esto. Si vas a tocar la UI del headline, NO toques estas reglas — pasa por el agente `insight-detector` primero.

## Tipos de insight

```ts
type InsightKind =
  | "stale_pile_growing"
  | "deal_cycle_lengthening"
  | "response_time_degraded"
  | "funnel_step_dropping"
  | "win_rate_improving"
  | "support_load_growing"
  | "all_quiet";

type Severity = "high" | "medium" | "positive" | "info";

type Insight = {
  kind: InsightKind;
  severity: Severity;
  headline: string;
  supportingMetrics: SupportMetric[];
  window: { current: WindowName; previous: WindowName };
  score: number;
};
```

## Reglas de detección

Todas las reglas trabajan sobre ventanas calculadas con `src/lib/window.ts`. Ver skill `window-comparator`.

### stale_pile_growing — HIGH

**Disparador**: el promedio de `stale_deals` en los últimos 7 días es **30%+ mayor** que el promedio de los 30 días previos.

```
mean(stale_deals, last7) > mean(stale_deals, prev30) * 1.30
```

**Score**: `(currentAvg / previousAvg) - 1`. Mayor crecimiento → mayor score.

**Headline ejemplo**: *"Pipeline congestionándose: {N} deals stale (last7), ciclo en {X}d (+{Y}d)"*. Soporte: `stale_deals.last7_avg`, `avg_deal_cycle_days.last30`.

### deal_cycle_lengthening — HIGH

**Disparador**: el ciclo medio de los últimos 30 días es 5+ días mayor que en los 30 previos.

```
median(avg_deal_cycle_days, last30) > median(avg_deal_cycle_days, prev30) + 5
```

**Score**: días de incremento (capear a 20).

**Headline ejemplo**: *"Ciclo de deals subió a {X}d (+{Y}d vs prev30)"*. Soporte: `avg_deal_cycle_days`, `stale_deals`, `deals_won`.

### response_time_degraded — HIGH

**Disparador**: tiempo medio de respuesta en los últimos 30 días es 20%+ mayor que en los 30 previos.

```
weightedAvg(avg_response_time_min, leads_created, last30)
  > weightedAvg(avg_response_time_min, leads_created, prev30) * 1.20
```

**Score**: incremento porcentual.

**Headline ejemplo**: *"Equipo respondiendo {X} min en promedio (+{Y}% vs mes pasado) — tumba conversión"*. Soporte: `avg_response_time_min`, conversión `lead→qual`.

### funnel_step_dropping — MEDIUM

**Disparador**: cualquiera de las tasas del funnel cae más de 5pp last30 vs prev30:
- `traffic → leads_created`
- `leads_created → leads_qualified`
- `leads_qualified → deals_created`
- `deals_created → deals_won`

```
rate(window=last30) - rate(window=prev30) < -0.05  // 5pp
```

**Score**: pp de caída (positivo en magnitud).

**Headline ejemplo**: *"Conversión {paso} cayó a {X}% (-{Y}pp)"*. Soporte: las dos métricas del paso afectado.

### win_rate_improving — POSITIVE

**Disparador**: win rate last30 supera al de prev30 por 5pp+.

```
winRate(last30) - winRate(prev30) > 0.05
```

**Score**: pp de mejora.

**Headline ejemplo**: *"Cerrando mejor: win rate {X}% (+{Y}pp) — replica lo que cambió"*. Soporte: `deals_won`, `deals_lost`, `avg_deal_cycle_days`.

### support_load_growing — MEDIUM

**Disparador**: `support_tickets_opened` crece 50%+ last30 vs prev30.

```
sum(support_tickets_opened, last30) > sum(support_tickets_opened, prev30) * 1.50
```

**Score**: ratio de crecimiento.

**Headline ejemplo**: *"Soporte: {N} tickets nuevos este mes (+{X}% vs mes pasado)"*. Soporte: `support_tickets_opened`, `support_avg_resolution_hours`.

**Cuidado**: el dataset puede tener tendencia general creciente en soporte (los 4 datasets lo muestran). Calibrar el umbral si dispara siempre.

### all_quiet — INFO

Si nada de lo anterior dispara, devolver:

```ts
{
  kind: "all_quiet",
  severity: "info",
  headline: "Sin alertas: día tranquilo",
  supportingMetrics: [
    // resumen del estado: win_rate, deals_won last30, response_time
  ],
  ...
}
```

## Resolución de prioridad

Ordenar candidatos por:
1. Severity: `high > medium > positive > info`.
2. Accionabilidad (kind priority): `stale_pile > deal_cycle > response_time > funnel_step > win_rate > support_load`.
3. Score descendente.

El #1 es el headline del día. Los #2 y #3 (si tienen severity ≥ medium o positive) aparecen como "también ojo a esto".

**Por qué accionabilidad antes que score**: el score de cada regla está en una escala distinta (ratio para stale_pile, días para deal_cycle, puntos porcentuales para win_rate). Compararlos directamente no tiene sentido. Validado en chat-2A · 2026-05-08: dataset A disparaba dealCycle como headline porque su score en días (7.495) > score de stalePile en ratio-1 (0.536), aunque PRD §2.1 exige stalePile como headline. Ajuste documentado: priorizar kind_priority sobre score dentro de la misma severidad.

## Ajuste de umbrales

Los umbrales son iniciales. Validar contra los 4 datasets:

- A debe disparar `stale_pile_growing` (high) y `deal_cycle_lengthening` (high) — preferir el primero por accionabilidad.
- B no debe disparar nada → `all_quiet`.
- C debe disparar `win_rate_improving` (positive).
- D debe disparar `response_time_degraded` (high) y posiblemente `funnel_step_dropping`.

Si un umbral no produce el comportamiento esperado, **NO** ajustes el headline para taparlo — ajusta el umbral, documenta el cambio aquí, y vuelve a validar.

## Estructura esperada en `src/insights/`

```
src/insights/
├── detect.ts        # función principal: (dataset) => Insight[] ordenados
├── rules/           # un archivo por kind, exportan { trigger, score, build }
│   ├── stalePile.ts
│   ├── dealCycle.ts
│   ├── responseTime.ts
│   ├── funnelStep.ts
│   ├── winRate.ts
│   └── supportLoad.ts
└── headline.ts      # construcción de strings de headline
```

Cada regla es una función pura con misma firma — facilita ajustes y tests unitarios sobre cada una.
