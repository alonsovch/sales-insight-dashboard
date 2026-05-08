# PROMPTS.md — Orquestación de chats

Cómo distribuir el trabajo entre múltiples chats de Claude Code para implementar la app sin colisiones.

## Resumen ejecutivo

| Fase | Modo | # chats simultáneos | Tareas |
|---|---|---|---|
| 0 | Secuencial | 1 | T01, T02 |
| 1 | Secuencial | 1 | T03 → T04 → T05/T06/T07 |
| **2** | **Paralelo** | **3** | A: T08–T10 + T_VAL_A · B: T11–T13 · C: T14–T16 |
| 3 | Secuencial | 1 | T17, T18 |
| 4 | Paralelo | hasta 3 | T19, T20, T21 |
| 5 | Secuencial | 1 | T22, T23, (T24 manual) |

**Máximo recomendado: 3 chats en paralelo**. Más chats no aceleran (los reviewers pelean por archivos compartidos como `package.json`) y cuesta más coordinarlos.

## Reglas de oro (leer antes de arrancar cualquier chat)

1. **Antes de abrir un chat nuevo, refresca `TASKS.md`**. Si una tarea está `[~]`, alguien más la tiene; salta o espera.
2. **Cada chat hace commit por tarea**. Mensaje: `Txx: <subject>`. Si dos chats van a tocar `package.json` (raro, pero pasa con `npm install`), el segundo espera al primer commit y hace `git pull` o `git rebase`.
3. **No avances de fase si hay tareas `[~]` o `[!]` de la fase anterior**. La paralelización funciona solo cuando los inputs son estables.
4. **Si un chat queda `[!]` (blocked)**, vuelve al hilo principal y resuelve antes de continuar.
5. **Cada chat empieza con el mismo bloque de bootstrap** (ver "Prompt base" abajo) y cierra con commit + sello en TASKS.md.

## Prompt base (común a todos los chats)

Pega esto al inicio de cada prompt; sustituye `<CHAT_ID>` y `<TAREAS>`:

```
Soy <CHAT_ID> trabajando en el repo Palvi prueba técnica. 

Antes de tocar nada:
1. Lee CLAUDE.md, PRD.md y TASKS.md completos.
2. Identifica las tareas <TAREAS> en TASKS.md.
3. Verifica que estén [ ] (pending). Si alguna está [~], detente y avísame.
4. Marca [~] con chat-id <CHAT_ID> antes de empezar cada tarea.

Para cerrar cada tarea aplica el "Definition of Done" de CLAUDE.md (typecheck + lint + tests + reviewers + commit + sello [x]).

Si te bloqueas o detectas conflicto con otro chat, marca [!] y avísame.
```

---

## Fase 0 — Fundación (1 chat, secuencial)

**Por qué secuencial**: T01 crea el `package.json` base; cualquier paralelismo aquí destroza el lockfile.

### Chat 0 — Scaffold

**Cuándo**: ahora.
**Tareas**: T01, T02.
**No tocar**: nada en `src/data`, `src/lib`, `src/insights`, `src/components`, `src/views` (todavía no existen y no es tu trabajo crearlos).

```
Soy chat-0 trabajando en el repo Palvi prueba técnica.

Antes de tocar nada:
1. Lee CLAUDE.md, PRD.md y TASKS.md completos.
2. Identifica las tareas T01, T02 en TASKS.md.
3. Marca [~] chat-0 antes de empezar cada una.

Ejecuta T01 (scaffold Vite + React + TS estricto + Tailwind + Recharts) y T02 (mover metrics.json a public/).

Verifica que `npm run dev` arranca y que `fetch('/metrics.json')` desde la app responde 200.

Cierra cada tarea con el "Definition of Done" de CLAUDE.md (typecheck + lint + commit + sello). Mensaje de commit: `Txx: <subject>`.

NO toques src/data, src/lib, src/insights, src/components ni src/views — sólo el esqueleto del scaffold.
```

**Espera a que cierre antes de pasar a Fase 1**.

---

## Fase 1 — Tipos + lib pura (1 chat, secuencial)

**Por qué secuencial**: T03 (tipos) es input de T04–T07. Si los split entre chats, los tipos se duplican.

### Chat 1 — Data layer + lib

**Cuándo**: tras commit de Chat 0.
**Tareas**: T03, T04, T05, T06, T07.
**No tocar**: `src/insights/`, `src/components/`, `src/views/`.

```
Soy chat-1 trabajando en el repo Palvi prueba técnica.

Antes de tocar nada:
1. Lee CLAUDE.md, PRD.md, TASKS.md.
2. Confirma que T01 y T02 estén [x].

Ejecuta secuencialmente: T03 (tipos del dominio en src/data/types.ts), T04 (loader de metrics.json), T05 (src/lib/window.ts), T06 (src/lib/format.ts), T07 (src/lib/severity.ts).

Reglas críticas (de PRD §5 y skills):
- Win rate = sum(won)/sum(won+lost), NUNCA mean(daily).
- avg_* en ventana = mediana o ponderado, NUNCA mean(mean).
- null se filtra antes de agregar y se renderiza "—".
- Color sigue `direction`, no asume.

Cierra cada tarea con el "Definition of Done" de CLAUDE.md. Pasa T05 y T06 por metric-reviewer + code-reviewer; T07 por metric-reviewer.

NO toques src/insights, src/components ni src/views.
```

**Espera a que cierre antes de Fase 2**.

---

## Fase 2 — Paralelo (3 chats simultáneos)

**Por qué paralelizable**: cada track toca archivos disjuntos por diseño.
- Track A: solo `src/insights/**`.
- Track B: solo `src/components/MetricCard.tsx`, `Sparkline.tsx`, `Funnel.tsx`.
- Track C: solo `src/components/InsightHeadline.tsx`, `DatasetSelector.tsx`, `MetricsGrid.tsx`.

**Importante**: Track B (T16 `MetricsGrid` depende de T11 `MetricCard`) tiene una dependencia interna; el chat 2B debe hacer T11 antes que T16, en orden. Lo mismo Track A con T08 → T09 → T_VAL_A.

### Cómo arrancar los 3 chats

Abre las 3 ventanas (o 3 sesiones) y pega los prompts **simultáneamente**. Pueden correr al mismo tiempo.

### Chat 2A — Detector de insights

**Tareas**: T08, T09, T10, T_VAL_A.
**Archivos exclusivos**: `src/insights/**`.
**No tocar**: `src/components/`, `src/views/`, `src/data/`, `src/lib/`.

```
Soy chat-2A trabajando en el repo Palvi prueba técnica, en paralelo con chat-2B y chat-2C.

Antes de tocar nada:
1. Lee CLAUDE.md, PRD.md, TASKS.md.
2. Confirma que T03–T07 estén [x].
3. Confirma que T08, T09, T10, T_VAL_A estén [ ].
4. Marca [~] chat-2A en cada una antes de empezar.

Ejecuta en orden: T08 (reglas individuales en src/insights/rules/), T09 (detect.ts), T10 (headline.ts), T_VAL_A (correr /analyze-dataset A/B/C/D y verificar headlines vs PRD §2.1).

Si algún umbral no produce el headline esperado, ajústalo en la regla, documenta el cambio en .claude/skills/insight-rules.md y vuelve a validar.

Reviewers: insight-detector + code-reviewer.

NO toques src/components, src/views, src/data ni src/lib. Si necesitas un helper que no está en lib/, márcalo como [!] y avísame — no lo crees tú.
```

### Chat 2B — Componentes de métricas

**Tareas**: T11, T12, T13.
**Archivos exclusivos**: `src/components/MetricCard.tsx`, `Sparkline.tsx`, `Funnel.tsx`.
**No tocar**: el resto de `src/components/`, `src/views/`, `src/data/`, `src/lib/`, `src/insights/`.

```
Soy chat-2B trabajando en el repo Palvi prueba técnica, en paralelo con chat-2A y chat-2C.

Antes de tocar nada:
1. Lee CLAUDE.md, PRD.md, TASKS.md.
2. Confirma que T03–T07 estén [x].
3. Confirma que T11, T12, T13 estén [ ].
4. Marca [~] chat-2B en cada una.

Ejecuta en orden: T11 (MetricCard.tsx), T12 (Sparkline.tsx), T13 (Funnel.tsx).

Reglas críticas:
- Color por direction, nunca asumido.
- null → "—", nunca 0.
- Sparkline con connectNulls={false}.
- Funnel calcula tasas con sum(num)/sum(den) por ventana.
- Reusa helpers de src/lib (formatMetricValue, formatDelta, severityOfDelta, rateWindow).

Reviewers: metric-reviewer + ui-reviewer + code-reviewer.

NO toques otros componentes (InsightHeadline, DatasetSelector, MetricsGrid son del chat-2C). Si necesitas extraer algo común, hazlo en un helper en src/lib (no en components compartidos) y avísame.
```

### Chat 2C — UI shell

**Tareas**: T14, T15, T16.
**Archivos exclusivos**: `src/components/InsightHeadline.tsx`, `DatasetSelector.tsx`, `MetricsGrid.tsx`.
**No tocar**: el resto de `src/components/`, `src/views/`, `src/data/`, `src/lib/`, `src/insights/`.
**Dependencia tácita con 2B**: T16 (`MetricsGrid`) usa `MetricCard` de T11. Si T11 aún está `[~]`, espera. En la práctica, T14 y T15 no la necesitan, así que arranca por ellos.

```
Soy chat-2C trabajando en el repo Palvi prueba técnica, en paralelo con chat-2A y chat-2B.

Antes de tocar nada:
1. Lee CLAUDE.md, PRD.md, TASKS.md.
2. Confirma que T03–T07 estén [x].
3. Confirma que T14, T15, T16 estén [ ].
4. Marca [~] chat-2C en cada una.

Orden sugerido: T14 (InsightHeadline), T15 (DatasetSelector), T16 (MetricsGrid).
T16 depende de T11 (MetricCard) terminado por chat-2B; si T11 aún está [~], deja T16 al final.

Reglas críticas:
- InsightHeadline domina visualmente (hero). Color por severity, ícono y palabra acompañando (a11y).
- DatasetSelector accesible por teclado, focus ring visible.
- MetricsGrid usa MetricCard, no duplica lógica.

Reviewers: ui-reviewer + (metric-reviewer para MetricsGrid) + (insight-detector para InsightHeadline tono).

NO toques MetricCard/Sparkline/Funnel (son del chat-2B). NO toques views/.
```

**Punto de sincronización**: cuando los 3 chats hayan cerrado todas sus tareas en `[x]`, recién pasa a Fase 3.

---

## Fase 3 — Composición (1 chat, secuencial)

**Por qué secuencial**: une todo lo anterior. Toca `Dashboard.tsx` y `App.tsx`, que son únicos.

### Chat 3 — Dashboard + App

**Cuándo**: tras Fase 2 cerrada.
**Tareas**: T17, T18.

```
Soy chat-3 trabajando en el repo Palvi prueba técnica.

Antes de tocar nada:
1. Lee CLAUDE.md, PRD.md, TASKS.md.
2. Confirma que toda la Fase 2 (T08–T16 + T_VAL_A) esté [x].

Ejecuta T17 (views/Dashboard.tsx) y T18 (App.tsx + DatasetContext).

T17: composición pura. DatasetSelector arriba, InsightHeadline debajo (hero), Funnel y MetricsGrid debajo. Sin lógica nueva.

T18: cargar metrics.json al mount con loading/error states. Context con selectedDataset + datos.

Reviewers: ui-reviewer + code-reviewer.

Verifica con `npm run dev` que la app levanta y muestra los 4 datasets correctamente.
```

---

## Fase 4 — Validación (paralelo, hasta 3 chats)

**Por qué paralelizable**: solo lectura/tests, no se pisan.

Puedes correr los 3 simultáneamente. Si solo abres 1, el orden recomendado es T20 (catch obvio en UI) → T19 (tests) → T21 (review).

### Chat 4A — Tests

**Tareas**: T19.
**Archivos**: `vitest.config.ts`, `src/lib/*.test.ts`, `src/insights/detect.test.ts`.

```
Soy chat-4A trabajando en el repo Palvi prueba técnica, en paralelo con chat-4B y chat-4C.

Antes de tocar nada:
1. Lee CLAUDE.md, PRD.md, TASKS.md.
2. Confirma que T18 esté [x].

Ejecuta T19: instala vitest, configura, escribe tests sobre src/lib/window, src/lib/format, src/insights/detect. detect.test.ts debe usar metrics.json real y verificar que A/B/C/D producen el headline esperado de PRD §2.1.

NO testees render de componentes banal. Sí testea lógica de ventanas, agregaciones, win_rate, manejo de null.

Reviewer: code-reviewer.
```

### Chat 4B — Verificación end-to-end

**Tareas**: T20.
**Archivos**: ninguno (solo verificación).

```
Soy chat-4B trabajando en el repo Palvi prueba técnica, en paralelo con chat-4A y chat-4C.

Antes de tocar nada:
1. Lee CLAUDE.md, PRD.md, TASKS.md.
2. Confirma que T18 esté [x].

Ejecuta T20: corre el comando /verify-app. Arranca dev server, abre la app con chrome-devtools, verifica los 4 datasets uno por uno.

Reporta como dice /verify-app: headline por dataset, errores en consola, warnings React, a11y básico.

NO modifiques código. Si encuentras bugs, márcalos como tarea nueva [ ] BUG-NN en TASKS.md y avísame.
```

### Chat 4C — Code review final

**Tareas**: T21.
**Archivos**: ninguno (solo lectura).

```
Soy chat-4C trabajando en el repo Palvi prueba técnica, en paralelo con chat-4A y chat-4B.

Antes de tocar nada:
1. Lee CLAUDE.md, PRD.md, TASKS.md.
2. Confirma que T18 esté [x].

Ejecuta T21: pasa el agente code-reviewer sobre todo src/. Lista TODOs huérfanos, código muerto, deps sin usar, anti-patrones del CLAUDE.md.

Reporta hallazgos. NO los arregles tú; márcalos como [ ] FIX-NN en TASKS.md.
```

---

## Fase 5 — Cierre (1 chat secuencial)

### Chat 5 — README + repo + entrega

**Cuándo**: tras todos los `[x]` de Fase 4 + cualquier `BUG-NN` o `FIX-NN` resuelto.
**Tareas**: T22, T23.

```
Soy chat-5 trabajando en el repo Palvi prueba técnica.

Antes de tocar nada:
1. Lee CLAUDE.md, PRD.md, TASKS.md.
2. Confirma que toda la Fase 4 esté [x] y que no queden BUG-NN/FIX-NN sin cerrar.

Ejecuta T22: invoca al agente readme-drafter para generar el README final de 1 página (sólo "Decisiones técnicas" + "Segunda iteración" + "Cómo correrlo").

Ejecuta T23: git init si falta, primer commit limpio con todos los cambios, `gh repo create palvi-prueba-tecnica --public --source=. --push`. Verifica que el repo es accesible públicamente.

T24 (video) es manual; recordame cuando T23 esté [x].
```

---

## FAQ

### ¿Puedo abrir más de 3 chats en paralelo?

Sí, pero **no acelera el camino crítico**. Las Fases 0, 1, 3, 5 son secuenciales por construcción. Las Fases 2 y 4 ya saturan los archivos disjuntos disponibles. Más chats = más overhead de coordinación sin ganancia.

### ¿Qué pasa si dos chats marcan `[~]` la misma tarea?

El primero gana por timestamp del commit del archivo `TASKS.md`. El segundo debe revertir y pasar a la siguiente tarea. **Esto es por qué cada chat hace commit por tarea** — el commit es la marca atómica.

### ¿Puedo saltarme reviewers para ir más rápido?

No. La regla "no marcar `[x]` sin reviewer aprobado" es lo que protege la calidad cuando paralelizas. Sin reviewers, los chats pueden romper invariantes del dominio (color por `direction`, manejo de `null`, etc.) sin que se note hasta el final.

### ¿Cuánto tarda esto en total?

Estimación con 3 chats en paralelo:

| Fase | Modo | Tiempo |
|---|---|---|
| 0 | Secuencial | ~10 min |
| 1 | Secuencial | ~25 min |
| 2 | Paralelo | ~40 min (track más lento) |
| 3 | Secuencial | ~15 min |
| 4 | Paralelo | ~20 min |
| 5 | Secuencial | ~15 min |
| **Total** | | **~2h 5min** |

Más video manual (~30 min). Total **~2h 35min**, dentro del presupuesto de 3h del enunciado.
