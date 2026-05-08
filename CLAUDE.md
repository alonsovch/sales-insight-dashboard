# CLAUDE.md

Contrato para sesiones de IA en este repositorio. Léelo siempre antes de tocar código.

## Overview

Reporte ejecutivo de métricas para un B2B SaaS. Single-page app que carga `metrics.json` (4 datasets A/B/C/D) y, para cada uno, **detecta y surfacea el insight prioritario del día** para un Jefe de Ventas con 5 minutos disponibles.

La fuente de verdad de qué construir está en [`PRD.md`](./PRD.md). Si este archivo y el PRD entran en conflicto, **el PRD gana** y este archivo se actualiza.

**Presupuesto de implementación: 3 horas**. Esto rige todas las decisiones — ninguna abstracción que no se pague en velocidad o claridad cabe en este repo.

## Stack

- **Vite** + **React 18** + **TypeScript estricto** (`strict: true`, `noUncheckedIndexedAccess: true`).
- **Tailwind CSS** para estilos.
- **Recharts** para charting.
- Estado con hooks nativos + Context. Sin Zustand/Redux.
- Datos cargados con `fetch('/metrics.json')` desde `public/`.

## Comandos

```bash
npm install          # instalar deps
npm run dev          # arranca Vite en :5173
npm run build        # build de producción
npm run preview      # sirve el build
npm run lint         # eslint
npm run typecheck    # tsc --noEmit
```

Si pides dev server, asume que `npm run dev` corre. Verifícalo con la herramienta de browser (chrome-devtools MCP) antes de declarar terminada cualquier tarea de UI.

## Estructura de carpetas

```
src/
├── data/        # carga + parsing + tipos derivados de metrics.json
├── lib/         # utilidades puras (sin React): ventanas, formato, agregaciones
├── insights/    # detector de insight prioritario (reglas + scoring)
├── components/  # piezas reutilizables (MetricCard, Sparkline, Funnel, etc.)
├── views/       # composición a nivel de pantalla (Dashboard)
└── main.tsx + App.tsx
```

`lib/` e `insights/` son **puros**: sin imports de React, sin estado, sin DOM. Eso permite testearlos como funciones y mantener la UI fina.

## Convenciones

- **TS estricto**. No `any`, no `as` salvo en boundaries (parsing del JSON). Tipos derivados de `metadata.metrics`, no hardcodeados.
- **Naming**:
  - Componentes: `PascalCase.tsx` (un componente por archivo).
  - Utilidades puras: `camelCase.ts`.
  - Tipos: `PascalCase`. Enums evitarse; preferir union types.
- **Imports**: relativos a la raíz con alias `@/` (configurar en `vite.config.ts` y `tsconfig.json`).
- **Sin comentarios decorativos**. Solo `// Why:` cuando el contexto es no obvio (ej: por qué `mean(mean)` está prohibido en agregaciones).
- **Componentes funcionales** únicamente. Hooks en orden estable, sin `if (cond) useState(...)`.

## Reglas de dominio (críticas)

Estas reglas vienen del PRD §5. Cualquier código que las viole es bug, aunque pase tipos.

1. **`direction` rige color y signo del delta**.
   - `lower_is_better` con delta positivo = ALERTA (rojo). Nunca verde.
   - Implementación recomendada: helper `severityOfDelta(metric, delta) → "positive" | "neutral" | "negative"`.

2. **`null` ≠ 0**.
   - Render: `—`.
   - Cálculos: filtrar antes de promediar/sumar.
   - El conteo `n` es de valores no nulos.

3. **Win rate sobre ventana**: `sum(deals_won) / sum(deals_won + deals_lost)`. **Nunca** promedio diario de tasas.

4. **Agregación de `avg_*`**: usar promedio ponderado o mediana en ventana. **Nunca** `mean(mean)`. Si no hay ponderación clara, documentar la elección con `// Why:` y preferir mediana.

5. **Ventanas estándar**: `last7 vs prev7`, `last30 vs prev30`, `last90 vs prev90`. Toda comparación visible debe declarar su ventana.

6. **Funnel**: tasas calculadas sobre suma de la ventana, no día por día.

## Detector de insight (módulo `src/insights/`)

- Entrada: dataset completo (datos + metadata).
- Salida: lista ordenada de `Insight` con `{ kind, severity, headline, supportingMetrics, window }`.
- La pieza creativa del producto vive aquí. Mantenerla **separada** de los componentes — eso permite ajustar reglas sin tocar UI.
- Reglas iniciales en PRD §6. Probar con los 4 datasets antes de cerrar (ver `/analyze-dataset`).

## Anti-patrones a evitar

- **Over-engineering**: no agregar Redux, no envolver fetch en una abstracción de "data layer", no escribir factories.
- **Charts decorativos**: cada gráfico tiene que soportar una decisión. Si no, fuera.
- **Comentarios JSDoc** en utilidades pequeñas. Nombres + tipos cargan ese peso.
- **Tests duplicando TS**: no testear "este componente renderiza"; sí testear lógica de ventanas/agregación/insight.
- **Mocks en tests de integración**. Si se testea el detector, usa `metrics.json` real.
- **Mobile-first** prematuro. v1 es desktop. Mobile sale en "Segunda iteración".
- **Estado global** para algo que vive en un solo componente.

## Flujo de trabajo con IA

- **Antes de codear**: confirmar la regla del PRD aplicable. Si la regla no existe, levantar la pregunta antes.
- **Durante**: usar las skills (`metric-formatter`, `window-comparator`, `insight-rules`) como referencia única para reglas reutilizables.
- **Antes de cerrar tarea de UI**: pasar el componente por el agente `ui-reviewer` y verificar la app real (no sólo build/typecheck).
- **Antes de commit**: pasar el diff por `code-reviewer`.

## Flujo por tarea (TASKS.md)

Toda sesión de Claude Code que trabaje en este repo opera sobre [`TASKS.md`](./TASKS.md). El flujo es **obligatorio** y no negociable:

1. **Lee `TASKS.md`** y identifica las tareas asignadas a este chat (ver `PROMPTS.md`). Si no hay asignación clara, **detente y pregunta**.
2. **Verifica que no estén `[~]` en otro chat**. Si lo están, salta a la siguiente. Nunca trabajes en paralelo sobre la misma tarea.
3. **Marca `[~]` con tu chat-id** antes de empezar. Ejemplo: `[~] T05 — Ventanas y agregaciones (chat-2A)`.
4. **Implementa** respetando archivos listados en la tarea. Si necesitas tocar un archivo no listado, primero **actualiza la tarea** (o crea una nueva).
5. **Auto-test** (en este orden):
   - `npm run typecheck` — debe pasar.
   - `npm run lint` — debe pasar.
   - `npm run test -- --run` — solo si la tarea tiene tests asociados.
6. **Pasa por los reviewers indicados** en la tarea. Cada reviewer es un sub-agente:
   - `metric-reviewer` para componentes/utils que tocan métricas.
   - `code-reviewer` para cualquier tarea que cambie código TS/TSX.
   - `ui-reviewer` para componentes visibles (idealmente con dev server arriba + chrome-devtools).
   - `insight-detector` para reglas/umbrales del módulo `src/insights/`.
   - **Si un reviewer devuelve "CAMBIOS REQUERIDOS", arregla y vuelve a pasar**. No marques done con hallazgos sin resolver.
7. **Marca `[x]` con sello** al cerrar. Formato: `[x] T05 — Ventanas y agregaciones ✓ chat-2A · YYYY-MM-DD`. Esto es la fuente de verdad de progreso entre chats.
8. **Commit** con mensaje `Txx: <subject>` (ej. `T05: window aggregations and delta helpers`). Hace visible tu trabajo a otros chats.
9. **Si quedas bloqueado**: marca `[!]` con motivo (`[!] T08 — falta T05 sin terminar`), no avances con dependientes.

### Definition of Done por tarea

Una tarea se marca `[x]` cuando **todas** las siguientes son ciertas:

- [ ] Archivos creados/modificados coinciden con los listados en la tarea.
- [ ] `npm run typecheck` pasa sin errores.
- [ ] `npm run lint` pasa sin errores.
- [ ] Tests asociados (si los hay) pasan.
- [ ] Cada reviewer indicado dio `APROBADO` (no `CAMBIOS REQUERIDOS`).
- [ ] Commit hecho con mensaje `Txx: <subject>`.
- [ ] La tarea fue actualizada en `TASKS.md` con el sello `✓ <chat-id> · <fecha>`.

Si alguna casilla falla, la tarea sigue en `[~]` o pasa a `[!]`. **Nunca marques `[x]` para "avanzar"**; el sello es el contrato con los otros chats.

## Comandos custom disponibles

- `/analyze-dataset A` — corre análisis sobre el dataset A y reporta hallazgos crudos (números, tendencias, candidatos a insight).
- `/add-metric foo` — flujo guiado para soportar una nueva métrica respetando las reglas de dominio.
- `/verify-app` — arranca dev server y valida con chrome-devtools que la UI funciona.

## Lo que NO hace este repo

- Backend, DB, autenticación.
- Multi-tenant.
- Alertas / notificaciones.
- Persistencia de preferencias.

Si una tarea pide algo de la lista anterior, **paren y pregunten** antes de implementar.
