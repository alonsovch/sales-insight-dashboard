---
description: Flujo guiado para soportar una nueva métrica en la app respetando las reglas de dominio.
argument-hint: <metric_key>
---

El usuario quiere agregar soporte para una métrica nueva: `$ARGUMENTS`.

Si `$ARGUMENTS` está vacío, pídeselo (key + label + unit + direction + descripción breve).

## Pasos

### 1. Diagnóstico
- Lee `metrics.json` y verifica si la métrica existe en `metadata.metrics` y/o en algún `days[].metrics`. Reporta:
  - ¿Está en metadata?
  - ¿Está poblada en los days? ¿Cuántos nulls?
  - ¿Tiene `direction`, `unit`, `label`, `description`?
- Si NO está en el JSON, **detente y avisa** — el detector trabaja sobre el JSON real, no se inventan métricas.

### 2. Confirmar tipo de agregación
Pregunta al usuario en qué categoría cae:

- **Sum** (count diario): traffic, leads_*, deals_*, support_tickets_opened-style.
- **Tasa** (numerador/denominador): win_rate-style. Pedir las dos métricas que la componen.
- **Promedio diario** (`avg_*`): pedir cuál es la métrica de "peso" para promedio ponderado.
- **Conteo a fin de día**: stale_deals-style. Se muestra último valor o promedio explícito, no se suma.

Esto define qué helper de `src/lib/window.ts` consume.

### 3. Confirmar regla de detección (opcional)
Si la métrica debe alimentar un insight nuevo:
- Pedir umbral concreto al usuario (no inventarlo).
- Esbozar la nueva regla en formato `insight-rules.md` (kind, severity, disparador, headline ejemplo).
- **No** la implementes hasta que el usuario apruebe el umbral.

### 4. Plan de cambios
Reporta exactamente qué archivos se tocan:

- `src/data/types.ts` — agregar entrada al union de `MetricKey` (si está hardcodeado; idealmente se deriva de metadata).
- `src/lib/window.ts` — sumar helper si la categoría lo requiere.
- `src/components/MetricCard.tsx` — generalmente no requiere cambios si está bien generalizado.
- `src/insights/rules/<nuevo>.ts` — sólo si va a generar un insight.
- `PRD.md §4.2` — agregar la métrica a la tabla.
- `CLAUDE.md` (si las reglas de dominio crecen).

### 5. Implementación
- Usa los helpers existentes (no recrees lógica).
- Respeta `metric-formatter` para render.
- Lee `direction` desde metadata.
- Maneja `null`.

### 6. Validación
- Corre `npm run typecheck` y `npm run lint`.
- Si hay dev server, verifica con `chrome-devtools` que la métrica se muestra en los 4 datasets.
- Pasa el componente afectado por `metric-reviewer`.

## Reglas

- NO hardcodees `direction` ni unidades — siempre desde metadata.
- NO copies y pegues una `MetricCard` por métrica. Generaliza.
- Si la métrica viene 100% null en algún dataset, la UI debe degradar elegante (sección oculta o "—" en todos lados), no romperse.
