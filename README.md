# Reporte ejecutivo de métricas — Palvi prueba técnica

SPA para un Jefe de Ventas B2B SaaS con 5 minutos antes de su primera reunión. La app no es un dashboard genérico: dado un dataset, detecta la señal dominante del momento y la surfacea como headline accionable. La diferencia entre datasets A/B/C/D viene de los datos, no de UI condicionada por dataset.

## Cómo correrlo

```bash
npm install
npm run dev          # http://localhost:5173
npm run test -- --run
```

## Decisiones técnicas

- **Vite + React 18 + TypeScript estricto + Tailwind + Recharts** — SPA pura, sin SSR; cold start rápido, HMR instantáneo en el presupuesto de 3h. TS con `strict: true` y `noUncheckedIndexedAccess: true` fuerza que las reglas de dominio (direction, null, ventanas) queden tipadas y no sean convención informal. Tailwind elimina el context-switch entre componente y archivo de estilo. Recharts tiene curva baja y cubre line/sparkline/funnel sin el costo de ECharts o D3.

- **Separación `lib/` / `insights/` / `components/` / `views/`** — `lib/` e `insights/` son módulos puros sin imports de React: se pueden testear como funciones y ajustar reglas/umbrales sin tocar ningún componente. `aggregateMetric.ts` (lógica de dominio PRD §5.4) vive en `lib/`, no en `components/`, para que cualquier consumidor la importe sin invertir dependencias.

- **Reglas de dominio centralizadas y reforzadas** — `direction` rige color y signo: `lower_is_better` con delta positivo es siempre rojo (helper `severityOfDelta`). `null` se renderiza `—` y se excluye de todas las agregaciones; el conteo `n` es de valores no nulos. `win_rate = sum(won) / sum(won + lost)` sobre la ventana completa, nunca `mean(mean)`. `stale_deals` se agrega con `endOfDayWindow` (último valor no nulo de la ventana), no con media ni suma — bug que se detectó dos veces en code review (FIX-01, FIX-15) antes de quedar limpio. Toda comparación visible declara su ventana (`last7 vs prev7`, `last30 vs prev30`, `last90 vs prev90`).

- **Detector de insights modular (`src/insights/`)** — seis reglas en `rules/*.ts`, cada una con firma `evaluate(days): { fired, insight }` que computa la ventana una sola vez por evaluación. El orquestador `detect.ts` ordena por `severity → kind_priority → score` y devuelve top 3. Cuando ninguna regla dispara, `allQuiet.ts` produce el headline "Sin alertas: día tranquilo". Ajustar un umbral o añadir una regla no toca ningún componente de UI.

- **Tests Vitest sólo sobre lógica pura** — `window.test.ts`, `format.test.ts` y `detect.test.ts` usan `metrics.json` real (no mocks). Se verificó que A/B/C/D producen los headlines exactos del PRD §2.1. No se testea render banal; TS estricto carga ese peso.

- **Estado: hooks + `DatasetContext`** — el estado global es una sola cosa (dataset seleccionado + datos cargados). Context nativo es suficiente; Zustand/Redux serían over-engineering para este scope.

- **Validación de boundary en `loadMetrics`** — `assertDatasetShape` valida en runtime que cada dataset declara exactamente las 11 keys esperadas en `metadata.metrics` y que cada `DayPoint.metrics` las contiene. Los errores identifican dataset/día/key faltante. El JSON vive en `public/` y se carga con `fetch`, sin bundlear los ~650KB en el artefacto.

## Segunda iteración

- **Tests de integración completos** — sólo se cubren utilidades puras críticas. Tests del flujo completo (carga → detect → render) y snapshots de componentes quedan para v2.
- **Filtros temporales custom** — rangos arbitrarios de fechas. No entró en 3h y la tesis (detector de prioridad) no los necesita en v1.
- **Drill-down por métrica** — vista detalle con histórico completo de cada métrica. Útil, pero en 5 minutos el usuario necesita el headline, no el detalle.
- **Comparación lado a lado entre datasets** — análisis valioso para producto pero fuera del contexto de uso (reunión en 5 min).
- **Persistencia de preferencias en localStorage** — dataset seleccionado, ventana activa. Trivial de implementar, no esencial para la tesis.
- **Exportar PDF / link compartible** — feature de colaboración; v1 es uso individual.
- **Tematización dark/light** — un solo tema claro es suficiente para desktop en la mañana; dark mode no impacta la tesis.
- **Mobile fino** — v1 es desktop-first. El usuario abre la app en su laptop, no en el celular.
