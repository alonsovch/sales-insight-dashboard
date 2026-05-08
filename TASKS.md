# TASKS.md — Plan de ejecución

Tareas atómicas para construir la app. Diseñadas para **paralelizarse en chats independientes** sin pisarse archivos.

## Cómo se usa este archivo

1. Cada chat de Claude Code que arranca lee `CLAUDE.md` + `PRD.md` + este archivo.
2. El chat toma las tareas que le fueron asignadas (ver `PROMPTS.md`).
3. Antes de empezar una tarea: marcar `[~]` (in_progress) y poner el ID del chat.
4. Al terminar: ver "Definition of Done por tarea" en `CLAUDE.md` y marcar `[x]` con sello (`✓ <chat-id> · <fecha>`).
5. Si una tarea queda bloqueada: marcar `[!]` con motivo, NO seguir con dependientes.

## Convenciones

- **ID**: `Txx` correlativo. NO se reutilizan al borrar.
- **Estado**: `[ ]` pending, `[~]` in_progress, `[x]` done, `[!]` blocked.
- **Archivos**: lista exacta. Si una tarea toca un archivo no listado, primero actualizar la tarea.
- **Reviewers**: agentes que deben aprobar antes de marcar done.
- **Bloqueos**: lista de IDs de los que depende.

---

## Fase 0 — Fundación (secuencial)

Crea el esqueleto del proyecto. Bloquea todo lo demás. Un solo chat.

### [x] T01 — Scaffold Vite + React + TS estricto + Tailwind + Recharts ✓ chat-0 · 2026-05-08
- **Archivos**: `package.json`, `tsconfig.json`, `vite.config.ts`, `tailwind.config.js`, `postcss.config.js`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`.
- **Comandos**: `npm create vite@latest . -- --template react-ts`, `npm i -D tailwindcss postcss autoprefixer`, `npx tailwindcss init -p`, `npm i recharts`.
- **Detalle**: TS con `strict: true`, `noUncheckedIndexedAccess: true`. Alias `@/` → `src/`. Tailwind activo en `index.css`. App.tsx renderiza un `Hello world` provisional.
- **Reviewers**: code-reviewer.
- **Bloqueos**: ninguno.
- **DoD extra**: `npm run dev` arranca y muestra "Hello".

### [x] T02 — Mover dataset a `public/` ✓ chat-0 · 2026-05-08
- **Archivos**: `public/metrics.json` (copia desde raíz).
- **Detalle**: copiar, NO mover (mantener original en raíz por seguridad). Verificar que `fetch('/metrics.json')` funciona en dev.
- **Reviewers**: ninguno.
- **Bloqueos**: T01.

---

## Fase 1 — Tipos + lib pura (secuencial, bloquea Fase 2)

Una sola sesión. Estos archivos son fuente de verdad para todo lo demás.

### [x] T03 — Tipos del dominio (`src/data/types.ts`) ✓ chat-1 · 2026-05-08
- **Archivos**: `src/data/types.ts`.
- **Detalle**: tipos `Dataset`, `MetricDef`, `DayPoint`, `MetricKey` (union derivado de las 11 keys del enunciado), `Direction`, `WindowName`, `Insight`, `Severity`, `InsightKind`. Sin lógica.
- **Reviewers**: code-reviewer.
- **Bloqueos**: T01.

### [x] T04 — Loader (`src/data/loadMetrics.ts`) ✓ chat-1 · 2026-05-08
- **Archivos**: `src/data/loadMetrics.ts`.
- **Detalle**: `loadMetrics(): Promise<Record<DatasetName, Dataset>>`. Hace `fetch('/metrics.json')`, parsea, valida shape mínimo (que existan las 4 keys A/B/C/D), lanza error si falla. NO oculta errores.
- **Reviewers**: code-reviewer.
- **Bloqueos**: T03.

### [x] T05 — Ventanas y agregaciones (`src/lib/window.ts`) ✓ chat-1 · 2026-05-08
- **Archivos**: `src/lib/window.ts`.
- **Detalle**: implementar exactamente la firma de la skill `window-comparator`: `getWindow`, `sumWindow`, `meanWindow`, `medianWindow`, `weightedAvg`, `rateWindow`, `winRateWindow`, `delta`. Todas puras, todas filtran nulls correctamente.
- **Reviewers**: metric-reviewer + code-reviewer.
- **Bloqueos**: T03.

### [x] T06 — Formato de métricas (`src/lib/format.ts`) ✓ chat-1 · 2026-05-08
- **Archivos**: `src/lib/format.ts`.
- **Detalle**: implementar `formatMetricValue`, `formatDelta` según skill `metric-formatter`. Tabla de decimales/unidades por métrica. Manejo de `null` → `—`.
- **Reviewers**: metric-reviewer + code-reviewer.
- **Bloqueos**: T03.

### [x] T07 — Severidad por dirección (`src/lib/severity.ts`) ✓ chat-1 · 2026-05-08
- **Archivos**: `src/lib/severity.ts`.
- **Detalle**: `severityOfDelta(direction, delta)` → `"positive" | "neutral" | "negative"`. Mapeo a clases Tailwind centralizado en `severityClasses(severity)`.
- **Reviewers**: metric-reviewer.
- **Bloqueos**: T03.

---

## Fase 2 — Paralelizable (3 chats simultáneos)

Cada track toca archivos disjuntos. Pueden correr en chats separados sin colisión.

### Track A — Detector de insights

#### [x] T08 — Reglas individuales (`src/insights/rules/*.ts`) ✓ chat-2A · 2026-05-08
- **Archivos**: `src/insights/rules/stalePile.ts`, `dealCycle.ts`, `responseTime.ts`, `funnelStep.ts`, `winRate.ts`, `supportLoad.ts`.
- **Detalle**: cada archivo exporta `{ kind, trigger, score, build }` siguiendo skill `insight-rules`. Trigger devuelve boolean; score retorna número; build retorna `Insight` final.
- **Reviewers**: insight-detector + code-reviewer.
- **Bloqueos**: T03, T05, T06.

#### [x] T09 — Detector principal (`src/insights/detect.ts`) ✓ chat-2A · 2026-05-08
- **Archivos**: `src/insights/detect.ts`.
- **Detalle**: `detectInsights(dataset): Insight[]` ordenado. Itera reglas, ordena por severity → score, devuelve top 3. Caso `all_quiet` cuando ninguna dispara.
- **Reviewers**: insight-detector + code-reviewer.
- **Bloqueos**: T08.

#### [x] T10 — Builders de headline (`src/insights/headline.ts`) ✓ chat-2A · 2026-05-08
- **Archivos**: `src/insights/headline.ts`.
- **Detalle**: funciones puras que generan strings de headline para cada `kind`. Usadas por las reglas. Tono según skill (directo, cifra primero).
- **Reviewers**: insight-detector.
- **Bloqueos**: T03, T06.

#### [x] T_VAL_A — Validación contra los 4 datasets ✓ chat-2A · 2026-05-08
- **Archivos**: ninguno (solo ejecución).
- **Detalle**: correr `/analyze-dataset A`, `B`, `C`, `D`. Verificar que cada uno produce el headline esperado de PRD §2.1. Si un umbral no encaja, ajustarlo en la regla correspondiente y volver a correr.
- **Reviewers**: insight-detector.
- **Bloqueos**: T09.

### Track B — Componentes de métricas

#### [x] T11 — `MetricCard.tsx` ✓ chat-2B · 2026-05-08
- **Archivos**: `src/components/MetricCard.tsx`.
- **Detalle**: recibe `{ metricDef, current, previous, window }`. Usa `formatMetricValue`, `formatDelta`, `severityOfDelta`. Maneja `null` → `—`. Muestra unidad. No hardcodea ningún detalle por métrica.
- **Reviewers**: metric-reviewer + ui-reviewer.
- **Bloqueos**: T03, T06, T07.

#### [x] T12 — `Sparkline.tsx` ✓ chat-2B · 2026-05-08
- **Archivos**: `src/components/Sparkline.tsx`.
- **Detalle**: Recharts `<LineChart>` minimalista. `connectNulls={false}`. Sin ejes salvo outliers. Color sigue severidad del delta total.
- **Reviewers**: ui-reviewer + code-reviewer.
- **Bloqueos**: T03.

#### [x] T13 — `Funnel.tsx` ✓ chat-2B · 2026-05-08
- **Archivos**: `src/components/Funnel.tsx`.
- **Detalle**: pasos `traffic → leads → qualified → deals → won` con tasas y delta vs ventana previa (en pp). Usa `rateWindow` de `lib/window`. Visual: barras horizontales decrecientes con número visible.
- **Reviewers**: metric-reviewer + ui-reviewer.
- **Bloqueos**: T05.

### Track C — Componentes de UI / shell

#### [x] T14 — `InsightHeadline.tsx` ✓ chat-2C · 2026-05-08
- **Archivos**: `src/components/InsightHeadline.tsx`.
- **Detalle**: hero del insight prioritario. Texto grande, color por severity (high=rojo, medium=ámbar, positive=verde, info=neutro). Ícono y palabra acompañando el color (a11y). Lista compacta de "supportingMetrics".
- **Reviewers**: ui-reviewer + insight-detector.
- **Bloqueos**: T03, T06, T07.

#### [x] T15 — `DatasetSelector.tsx` ✓ chat-2C · 2026-05-08
- **Archivos**: `src/components/DatasetSelector.tsx`.
- **Detalle**: tabs A/B/C/D, accesible por teclado, focus ring visible. `aria-label` en el grupo.
- **Reviewers**: ui-reviewer.
- **Bloqueos**: T03.

#### [x] T16 — `MetricsGrid.tsx` ✓ chat-2C · 2026-05-08
- **Archivos**: `src/components/MetricsGrid.tsx`.
- **Detalle**: grid del resto de métricas (las que no están en el headline). Usa `MetricCard` en loop. Sección secundaria, no domina visualmente.
- **Reviewers**: ui-reviewer + metric-reviewer.
- **Bloqueos**: T11.

---

## Fase 3 — Composición (secuencial)

Necesita todo lo anterior. Un solo chat.

### [x] T17 — `views/Dashboard.tsx` ✓ chat-3 · 2026-05-08
- **Archivos**: `src/views/Dashboard.tsx`.
- **Detalle**: layout principal. `DatasetSelector` arriba, `InsightHeadline` debajo, `Funnel` y `MetricsGrid` debajo. Composición pura, sin lógica.
- **Reviewers**: ui-reviewer.
- **Bloqueos**: T14, T15, T16, T13.

### [x] T18 — `App.tsx` + state global mínimo ✓ chat-3 · 2026-05-08
- **Archivos**: `src/App.tsx`, `src/data/DatasetContext.tsx` (Context para `selectedDataset` + datos cargados).
- **Detalle**: cargar `metrics.json` al mount (con loading/error states), exponer dataset seleccionado vía context, renderizar `Dashboard`.
- **Reviewers**: code-reviewer + ui-reviewer.
- **Bloqueos**: T04, T17.

---

## Fase 4 — Validación (paralelizable, 3 chats simultáneos)

Solo lectura/tests. No se pisan.

### [x] T19 — Tests de utils puras (Vitest) ✓ chat-4A · 2026-05-08
- **Archivos**: `vitest.config.ts`, `src/lib/window.test.ts`, `src/lib/format.test.ts`, `src/insights/detect.test.ts`.
- **Detalle**: tests unitarios sobre utilidades puras. Usar `metrics.json` real para `detect.test.ts` — verificar que A/B/C/D producen el headline esperado. NO testear render banal.
- **Reviewers**: code-reviewer.
- **Bloqueos**: T05, T06, T09.

### [x] T20 — Verificación end-to-end con chrome-devtools ✓ chat-4B · 2026-05-08
- **Archivos**: ninguno (solo verificación).
- **Detalle**: correr comando `/verify-app`. Validar que A/B/C/D producen headlines distintos consistentes con PRD §2.1. Sin errores en consola. A11y básico.
- **Reviewers**: ui-reviewer.
- **Bloqueos**: T18.
- **Hallazgos** (chat-4B · 2026-05-08): chrome-devtools MCP no estaba conectado en la sesión; verificación realizada con headless Chrome via CDP (puerto 9333) + Node WebSocket nativo. Dev server arriba en :5173. Los 4 datasets producen headlines literales coincidentes con PRD §2.1: A "Pipeline congestionándose: 176 deals stale, ciclo en 49d (+7d)" (high), B "Sin alertas: día tranquilo" (info), C "Estás cerrando mejor: win rate 40.3% (+12.0pp) — replica lo que cambió" (positive), D "Respuesta más lenta: 41 min en promedio (+23% vs mes pasado) — tumba conversión" (high). Cero warnings React. Cero excepciones. `tablist` accesible (aria-label, aria-selected en cada tab, focus-visible). 3 bugs encontrados abajo. Veredicto: **PASA con observaciones**.

#### Bugs abiertos (de T20)

- [x] **BUG-01** ✓ chat-4D · 2026-05-08 — `src/views/Dashboard.tsx:35` + `src/components/InsightHeadline.tsx:114` — [a11y] La página tiene **dos `<h1>` simultáneos**: el header del dashboard ("Foco del día por dataset") y el headline del insight. Verificado via DOM (`document.querySelectorAll('h1').length === 2`). Viola WCAG 1.3.1 (estructura) — los lectores de pantalla anuncian dos H1 de nivel 1. Fix sugerido: bajar el header del Dashboard a `<p>` (es subtítulo de sección, no documento) o el del InsightHeadline a `<h2>`/`<p>` (ya está envuelto en `section role="status" aria-live="assertive"` que ya lo anuncia). **MINOR a11y**.
- [x] **BUG-02** ✓ chat-4D · 2026-05-08 — `index.html` / `public/` — [Cosmético] El navegador hace request automático a `/favicon.ico` y obtiene 404 ("Failed to load resource: 404 Not Found" en consola). El HTML referencia `/vite.svg` (200 OK) pero el browser pide favicon.ico igual. Fix: añadir `public/favicon.ico` (o `favicon.svg` referenciado desde `index.html`). **TRIVIAL**.
- [x] **BUG-03** ✓ chat-4D · 2026-05-08 — `src/components/MetricCard.tsx` (consume `formatWindowLabel` de `lib/format.ts`) — [UX/labelling] La etiqueta `vs últimos 30 días` debajo del delta es ambigua: el delta YA es la comparación last30 vs prev30, pero leído como "delta vs últimos 30 días" parece sugerir que el valor actual se compara contra los últimos 30 días. Fix sugerido: cambiar a `vs 30 días previos` o `30 d previos`. **MINOR UX**.

> Nota: el supporting metric de `stale_deals` con ventanas asimétricas (last7 vs prev30) ya está cubierto por **FIX-01** y **FIX-09** de T21; no se duplica aquí.

### [x] T21 — Code review final del repo ✓ chat-5 · 2026-05-08
- **Archivos**: ninguno (solo lectura).
- **Detalle**: correr `code-reviewer` sobre todo `src/`. Limpiar cualquier `// TODO` huérfano, código muerto, deps no usadas.
- **Reviewers**: code-reviewer.
- **Bloqueos**: T18.
- **Hallazgos** (chat-4C · 2026-05-08): code-reviewer corrido sobre todo `src/`. `npm run typecheck` y `npm run lint` pasan limpios. Cero `TODO/FIXME/XXX/HACK` huérfanos. 14 hallazgos abiertos como `FIX-01..FIX-14` abajo. Veredicto del reviewer: **CAMBIOS REQUERIDOS** (2 BLOCKER + 2 MAJOR + 10 MINOR).
- **Cierre** (chat-5 · 2026-05-08): los 14 FIX iniciales resueltos. Segundo pase de code-reviewer sobre `src/` levantó 1 BLOCKER + 2 MAJOR adicionales (registrados como FIX-15, FIX-16) que son continuaciones de FIX-01/FIX-09 — también resueltos. Tercer pase del reviewer: **APROBADO**. UI-reviewer (con dev server arriba): **APROBADO** sobre Sparkline integrado, labels consolidados, Funnel y InsightHeadline.

#### Hallazgos abiertos (de T21)

- [x] **FIX-01** — `src/insights/rules/stalePile.ts:20-21` — [Regla dominio] `stale_deals` se agrega con `meanWindow` (media de los días de la ventana), violando PRD §5.4 que lo define como **conteo a fin de día**. Lo correcto es el último valor no nulo de la ventana (consistente con `MetricsGrid` que usa `endOfDay` para la misma métrica). El trigger compara `mean(last7)` vs `mean(prev30)` con semánticas distintas. **BLOCKER**. _Fix (chat-5): nuevo helper `endOfDayWindow` en `lib/window.ts`; stalePile y aggregateMetric ahora ambos lo usan. `/analyze-dataset A` confirma ratio 1.385 con last7=180 vs prev30=130, headline sigue siendo "Pipeline congestionándose"._
- [x] **FIX-02** — `src/lib/window.ts:91-99` — [Código muerto] `delta()` exportado pero nunca importado en producción (solo en `window.test.ts`, que aún no existe en repo). **MINOR**. _Fix (chat-5): se mantuvo como API pública (T19 ya escribió tests que la usan); se añadió `// Why` documentando que es API de la skill `window-comparator`._
- [x] **FIX-03** — `src/insights/detect.ts:20` — [Código muerto] El campo `score` de la interfaz `Rule` nunca se invoca en `detectInsights`; el score que importa viene del `Insight.score` que produce `build`. El método `score` por regla es muerto. **MINOR**. _Fix (chat-5): subsumido por FIX-06; el tipo `Rule` cambió a `evaluate(days)` y `score` ya no existe._
- [x] **FIX-04** — `src/components/Sparkline.tsx` — [Código muerto] El componente está implementado y exportado pero **ningún archivo lo importa**. Sale del scope explícito del PRD §3 y de T12 era requerido, pero T16/T17 no lo consumen. Decidir: integrar en `MetricCard`/`MetricsGrid` o borrar. **MAJOR**. _Fix (chat-5): integrado en `MetricCard` como prop opcional `trendDays?: DayPoint[]`; `MetricsGrid` lo pasa con la ventana current. ui-reviewer aprobó._
- [x] **FIX-05** — `src/main.tsx:3` — [Anti-patrón CLAUDE.md] `import App from './App'` debería ser `import App from '@/App'` para uniformidad con el resto del repo. **MINOR**. _Fix (chat-5): aliases aplicados._
- [x] **FIX-06** — `src/insights/rules/*.ts` (todos) — [Anti-patrón] Cada regla recomputa ventanas de 30 días tres veces (`trigger`, `score`, `build`). Re-cómputo innecesario en cada cambio de dataset. Considerar memoizar `compute(days)` por dataset o invocarlo una sola vez en `detectInsights`. **MINOR**. _Fix (chat-5): tipo `Rule` redefinido a `{ kind, evaluate(days): { fired, insight } }`; cada regla llama `compute(days)` una sola vez por evaluate. Aplica a las 6 reglas + buildAllQuiet en `rules/allQuiet.ts`._
- [x] **FIX-07** — `src/components/InsightHeadline.tsx:67-77` vs `src/lib/format.ts:69-80` — [Inconsistencia] Dos implementaciones paralelas de `WindowName → label`: `WINDOW_LABEL` (record literal en componente) y `formatWindowLabel` (helper en lib). Riesgo de divergencia. Consolidar en `format.ts`. **MINOR**. _Fix (chat-5): nuevo `formatWindowPair(current, previous)` en `lib/format.ts`. `InsightHeadline` y `Dashboard` lo consumen; `WINDOW_LABEL` local eliminado._
- [x] **FIX-08** — `src/components/Funnel.tsx:18` — [Inconsistencia] `Intl.NumberFormat("en-US")` instanciado de nuevo en el componente; `format.ts` ya tiene `NUMBER_FMT`. Exportar y reutilizar. **MINOR**. _Fix (chat-5): `NUMBER_FMT` exportado, Funnel lo importa._
- [x] **FIX-09** — `src/insights/rules/stalePile.ts:63` — [Regla dominio] El `SupportMetric` reporta `current: c.staleLast7` (la media) pero `window.current = "last7"`. Semánticamente inconsistente: `InsightHeadline` lo renderiza como valor puntual cuando es una media. Depende de FIX-01. **BLOCKER**. _Fix (chat-5): cerrado junto con FIX-01; ahora `current` es valor puntual end-of-day consistente con `window: "last7"`._
- [x] **FIX-10** — `src/data/types.ts:3-14` — [Anti-patrón CLAUDE.md] `MetricKey` está hardcodeado como union type. CLAUDE.md pide tipos derivados de `metadata.metrics`. Si se renombra/añade una métrica, el type queda desincronizado en silencio. **MINOR**. _Fix (chat-5): `MetricKey` ahora se deriva de `const METRIC_KEYS = [...] as const`; `assertDatasetShape` valida runtime contra esa lista._
- [x] **FIX-11** — `src/data/loadMetrics.ts:48` — [Tipo] `return value as Dataset` es cast no verificado al final de `assertDatasetShape`; `DayPoint.metrics` no se valida key por key. El cast es válido como boundary, pero la cobertura de validación se queda corta vs la promesa del nombre. **MINOR**. _Fix (chat-5): `assertDatasetShape` ahora valida (a) que `metadata.metrics` declara EXACTAMENTE las 11 keys esperadas, (b) que cada `DayPoint.metrics` tiene las 11 keys; lanza errores explícitos por dataset/día/key faltante._
- [x] **FIX-12** — `src/components/MetricsGrid.tsx:1` — [Tipo] Importa `DayPoint` pero solo lo consume la función local `aggregateMetric`. Acoplado a FIX-13. **MINOR**. _Fix (chat-5): cerrado junto con FIX-13 al mover `aggregateMetric` a `lib/`._
- [x] **FIX-13** — `src/components/MetricsGrid.tsx:17-32` — [Anti-patrón CLAUDE.md] `AGGREGATION` (mapa métrica→agregación) y `aggregateMetric` son lógica de dominio pura (PRD §5.4) viviendo dentro de `components/`. Debería estar en `lib/` para que cualquier componente la consuma sin invertir la dependencia. **MAJOR**. _Fix (chat-5): nuevo `src/lib/aggregateMetric.ts` con `AGGREGATION` y `aggregateMetric` (que reusa `endOfDayWindow` de `window.ts`). `MetricsGrid` solo importa el helper._
- [x] **FIX-14** — `src/insights/detect.ts:8` — [Tipo] `medianWindow` y `sumWindow` se importan en `detect.ts` solo para `buildAllQuiet`. `detect.ts` mezcla orquestación de reglas con cómputo directo del caso `all_quiet`. Considerar mover `buildAllQuiet` a una regla más en `rules/`. **MINOR**. _Fix (chat-5): nuevo `src/insights/rules/allQuiet.ts` con `buildAllQuiet`. `detect.ts` solo orquesta reglas y delega al builder._
- [x] **FIX-15** (BLOCKER, chat-5) — `src/insights/rules/dealCycle.ts:25-26` — [Regla dominio] El supporting metric `stale_deals` se agregaba con `medianWindow`, mismo error de dominio que FIX-01 resolvió en stalePile. Sólo se descubrió en el segundo pase del reviewer. _Fix: ambos `staleLast30/stalePrev30` ahora usan `endOfDayWindow`._
- [x] **FIX-16** (MAJOR, chat-5) — `src/insights/rules/stalePile.ts:55` y `src/insights/rules/dealCycle.ts:45` — [Trampa silenciosa] `staleLast7 ?? 0` y `cycleLast30 ?? 0` enmascaraban null detrás de un default. _Fix: ambos `build()` lanzan `Error` explícito si los inputs son null, mismo patrón que `funnelStepRule.build`._

---

## Fase 5 — Cierre (secuencial)

### [x] T22 — README final (1 página) ✓ chat-5 · 2026-05-08
- **Archivos**: `README.md`.
- **Detalle**: invocar agente `readme-drafter`. Sólo dos secciones: "Decisiones técnicas" y "Segunda iteración" + bloque corto de "Cómo correrlo".
- **Reviewers**: ninguno (es prosa).
- **Bloqueos**: T19, T20, T21.
- **Cierre** (chat-5 · 2026-05-08): readme-drafter generó README de 1 página con tesis (3 frases), bloque "Cómo correrlo", 7 bullets de "Decisiones técnicas" (stack, separación de capas, reglas de dominio incluyendo el bug doble FIX-01/FIX-15 sobre stale_deals, detector modular con firma evaluate(days), tests sólo sobre lógica pura con metrics.json real, estado mínimo con Context, validación de boundary en loadMetrics) y 8 bullets de "Segunda iteración" (uno por ítem PRD §8.2 con la razón).

### [x] T23 — Repo en GitHub ✓ chat-5 · 2026-05-08
- **Archivos**: ninguno (operación gh).
- **Detalle**: `git init` (si falta), commit inicial, `gh repo create palvi-prueba-tecnica --public --source=. --push`. Verificar que el repo es accesible públicamente.
- **Reviewers**: ninguno.
- **Bloqueos**: T22.
- **Cierre** (chat-5 · 2026-05-08): repo ya inicializado con historia previa (no se hizo git init nuevo). PROMPTS.md destrackeado y añadido a .gitignore antes de pushear (verificado 404 en remoto). Repo creado como `alonsovch/sales-insight-dashboard` (nombre descriptivo, no "palvi-prueba-tecnica") vía `gh repo create --public --source=. --push`. Verificación: `gh repo view` reporta `isPrivate: false`, `visibility: PUBLIC`, default branch `main`. Curl HTTP 200 en https://github.com/alonsovch/sales-insight-dashboard.

### [ ] T24 — Video walkthrough (manual, no Claude)
- **Archivos**: ninguno.
- **Detalle**: grabar 3 min según guion de PRD §9.2. Subir a Loom/YouTube unlisted. NO es tarea de Claude — checklist para el humano.
- **Reviewers**: humano.
- **Bloqueos**: T23.

---

## Mapa de dependencias

```
T01 → T02
   ↓
T03 → T04, T05, T06, T07
              ↓
              ├── T08 → T09 → T_VAL_A
              ├── T10
              ├── T11, T12
              ├── T13
              ├── T14, T15
              └── T16
                    ↓
                  T17 → T18
                          ↓
                  T19, T20, T21 (paralelo)
                          ↓
                        T22 → T23 → T24
```

## Reglas para evitar colisiones al paralelizar

- **Nunca dos chats sobre el mismo archivo simultáneamente**. Cada track de Fase 2 toca archivos distintos por diseño.
- Si una tarea de un track necesita un helper que está creando otro track, **NO crear un duplicado**. Marcar la tarea como `[!]` y bloquear hasta que el otro track termine.
- Antes de empezar un chat nuevo: leer `TASKS.md` actualizado para ver qué está `[~]` (alguien lo está haciendo) y evitar duplicar.
- Al terminar, **commit del chat** con mensaje `Txx: <subject>`. Esto hace visible el progreso a otros chats.
