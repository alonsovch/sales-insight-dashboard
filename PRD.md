# PRD — Reporte ejecutivo de métricas (Palvi prueba técnica)

> Documento vivo de producto. Las decisiones aquí guían toda la implementación. Si en el código aparece tensión con este documento, primero se actualiza este documento.

## 1. Problema y usuario

**Usuario**: Jefe de Ventas de un B2B SaaS.

**Contexto de uso**: abre la app en la mañana, **tiene 5 minutos** antes de su primera reunión. Su trabajo es aumentar las ventas y mejorar la atención al cliente. Necesita salir de la app sabiendo **dónde poner foco hoy**.

**Insumo**: un único `metrics.json` con 4 datasets (A, B, C, D) — misma estructura, comportamientos distintos. La app debe responder correctamente a cada uno, no sólo al primero.

## 2. Tesis de producto

**La app NO es un dashboard genérico de métricas. Es un detector de prioridad.**

Un dashboard tradicional muestra todo en cards y deja al usuario decidir qué importa. Eso falla en el contexto de uso: 5 minutos no alcanzan para escanear 11 métricas × 365 días × 4 datasets.

La tesis es: **dado un dataset, la app detecta la señal dominante del momento y la surfacea como headline accionable**. Las métricas individuales viven debajo, como soporte de la tesis del día — no como protagonistas.

### 2.1 Validación con los 4 datasets

Análisis de los datos confirma que cada dataset cuenta una historia distinta. Un dashboard "todo igual para todos" fallaría en al menos 3 de 4:

| Dataset | Señal dominante (datos reales) | Headline esperado | Acción sugerida |
|---|---|---|---|
| **A** | `stale_deals` 94 → 175 (last7), `avg_deal_cycle_days` 40 → 47 | "Pipeline congestionándose: 175 deals stale, ciclo +7d" | Revisar deals viejos, forzar cierres o descartar |
| **B** | Todo plano, `win_rate` 27% estable, sin outliers | "Sin alertas: aquí va el resumen del día" | Operación normal, foco en pipeline futuro |
| **C** | `win_rate` 28% → 40%, `deals_won` +60% en last30 | "Estás cerrando mejor — replica lo que cambió" | Identificar qué cambió en proceso/equipo |
| **D** | `avg_response_time_min` 33 → 41, `lead→qual` cae | "Respuesta más lenta — eso tumba conversión" | Bajar el SLA de respuesta |

Esto se demuestra en el video de 60s cambiando entre A y D: la app debe priorizar cosas distintas, no sólo cambiar números.

## 3. Comportamiento esperado por dataset

La aplicación tiene **un único modo de presentación**. La diferencia entre datasets viene de los datos que producen el insight, no de UI condicionada por dataset.

Estructura visual por defecto:
1. **Selector de dataset** (A/B/C/D) — siempre visible.
2. **Headline del día** — un párrafo corto con la señal dominante. Tono directo. Color/icono según severidad.
3. **2–3 métricas de soporte** — las que sustentan el headline, con delta vs período de comparación explícito.
4. **Funnel** — tráfico → leads → leads calificados → deals → deals ganados, con tasas por paso.
5. **Resto de métricas** — accesibles pero no dominantes (sección plegable o pestaña).

## 4. Modelo de datos

### 4.1 Estructura

```ts
type Dataset = {
  metadata: {
    start_date: string;       // ISO (YYYY-MM-DD)
    end_date: string;
    days: number;             // 365
    metrics: MetricDef[];
  };
  days: DayPoint[];
};

type MetricDef = {
  key: string;
  label: string;
  unit: string;
  direction: "higher_is_better" | "lower_is_better";
  description: string;
};

type DayPoint = {
  date: string;
  metrics: Record<string, number | null>;
};
```

### 4.2 Métricas (las 11 que vienen en `metadata.metrics`)

| Key | Unit | Direction |
|---|---|---|
| `traffic` | visits | higher_is_better |
| `leads_created` | leads | higher_is_better |
| `leads_qualified` | leads | higher_is_better |
| `deals_created` | deals | higher_is_better |
| `deals_won` | deals | higher_is_better |
| `deals_lost` | deals | lower_is_better |
| `avg_response_time_min` | min | lower_is_better |
| `avg_deal_cycle_days` | days | lower_is_better |
| `stale_deals` | deals | lower_is_better |
| `support_tickets_opened` | tickets | lower_is_better |
| `support_avg_resolution_hours` | hours | lower_is_better |

### 4.3 Glosario (para no adivinar dominio)

- **Lead** — persona/empresa que mostró interés. `leads_created` cuenta los nuevos del día.
- **Lead calificado** — lead que ventas considera prospecto real. `leads_qualified`.
- **Deal** — oportunidad de venta abierta. `deals_created` cuenta nuevos del día.
- **Deal ganado/perdido** — `deals_won` y `deals_lost` son cierres del día con cada resultado.
- **Tiempo de respuesta** — minutos desde que llega un lead hasta el primer contacto.
- **Deal cycle** — días entre apertura y cierre, **promedio sobre los deals que cerraron ese día**.
- **Stale deal** — deal abierto > 60 días, sin cerrar. **Conteo a fin de día**.
- **Win rate** — `sum(deals_won) / sum(deals_won + deals_lost)` sobre una **ventana**. Métrica de período, no de cohorte.
- **Funnel** — `traffic → leads_created → leads_qualified → deals_created → deals_won`.
- **Tickets de soporte** — `support_tickets_opened` cuenta los abiertos hoy; `support_avg_resolution_hours` es el promedio de horas para resolver los abiertos hoy.

## 5. Reglas de presentación (críticas)

Estas reglas son la médula del producto. Cualquier componente que muestre una métrica debe respetarlas.

### 5.1 Dirección y color

- `direction: higher_is_better` con delta positivo → verde (positivo).
- `direction: higher_is_better` con delta negativo → rojo (alerta).
- `direction: lower_is_better` con delta positivo → **rojo (alerta)**, no verde.
- `direction: lower_is_better` con delta negativo → verde (positivo).

Nunca asumir que "subir" es bueno. Siempre consultar `direction`.

### 5.2 Manejo de `null`

- `null` significa "no aplica ese día" (ej: `avg_response_time_min` cuando no hubo leads).
- Se renderiza como `—`, **nunca como `0`**.
- Se **excluye** del cálculo de promedios y agregaciones.
- El conteo `n` de la ventana es el número de días con valor no nulo.

### 5.3 Comparación de ventanas

- Toda comparación debe declarar la ventana en UI: "vs últimos 7 días", "vs últimos 30 días".
- Ventanas estándar: `last7 vs prev7`, `last30 vs prev30`. Para tendencia larga: `last90 vs prev90`.
- El delta se muestra como **valor absoluto + porcentaje** cuando ambos sean informativos. Para tasas (win_rate), preferir delta absoluto en puntos porcentuales (pp).

### 5.4 Agregaciones por ventana

- **Sumas** (traffic, leads_*, deals_*, support_tickets_opened): `sum` de la ventana, ignorando nulls.
- **Tasas** (win_rate, conversiones del funnel): `sum(numerador) / sum(denominador)` sobre la ventana. **NUNCA** promedio de tasas diarias.
- **Promedios diarios** (`avg_response_time_min`, `avg_deal_cycle_days`, `support_avg_resolution_hours`): para agregar en ventana, usar **promedio ponderado** por la métrica subyacente, o **mediana** si la ponderación no está disponible. **NUNCA** `mean(mean)` simple sin documentarlo.
- **Conteos a fin de día** (`stale_deals`): se muestra el último valor de la ventana o un promedio explícito; no se suman.

### 5.5 Funnel

- Tasas: `leads_created/traffic`, `leads_qualified/leads_created`, `deals_created/leads_qualified`, `deals_won/deals_created`.
- Siempre sobre **ventana agregada**, no día por día.
- Mostrar tasa absoluta y delta vs ventana previa.

## 6. Detección de insight prioritario

El módulo `src/insights/` clasifica señales y elige la más relevante. Reglas iniciales (umbrales ajustables después de ver los 4 datasets):

| Tipo | Disparador | Severidad |
|---|---|---|
| **stale_pile_growing** | `stale_deals.last7_avg` > `stale_deals.prev30_avg * 1.3` | high |
| **deal_cycle_lengthening** | `avg_deal_cycle_days.last30` > `prev30 + 5d` | high |
| **response_time_degraded** | `avg_response_time_min.last30` > `prev30 * 1.2` | high |
| **funnel_step_dropping** | cualquier paso del funnel cae > 5pp last30 vs prev30 | medium |
| **win_rate_improving** | `win_rate.last30` > `prev30 + 5pp` | positive |
| **support_load_growing** | `support_tickets_opened.last30` > `prev30 * 1.5` | medium |
| **all_quiet** | ninguna de las anteriores | info |

Se calcula score por insight; el de mayor severidad (o más específico) se vuelve **headline**. Otros 1–2 con score relevante se muestran como soporte. Si todo está plano, headline = "Sin alertas: día tranquilo".

## 7. Stack y por qué

| Capa | Decisión | Por qué |
|---|---|---|
| Build tool | **Vite** | SPA pura sin SSR; cold start rápido, HMR instantáneo. Next.js sería overkill. |
| UI | **React 18 + TypeScript estricto** | Pedido del enunciado. TS estricto fuerza que las reglas de dominio queden tipadas. |
| Styling | **Tailwind CSS** | Velocidad de iteración en 3h. Cero context-switch entre archivo de estilo y componente. |
| Charting | **Recharts** | Curva baja, declarativo, suficiente para line/bar/sparkline. ECharts sería más potente pero come tiempo. |
| Estado | **Hooks + Context** | El estado es chico (dataset seleccionado + datos cargados). Zustand/Redux innecesarios. |
| Datos | **fetch a `/metrics.json`** desde `public/` | No bundlear 650KB de JSON; permite cachear y, si fuera necesario, reemplazar el archivo sin rebuild. |
| Tests | **Solo si sobra tiempo**, sobre utilidades puras (`window-comparator`, `metric-formatter`, `insight-detector`) con Vitest. | TS estricto + revisión manual cubren la mayor parte. Tests pagan más en lógica pura. |

## 8. Scope

### 8.1 IN — entra en las 3 horas

- Carga de `metrics.json` y selector de dataset (A/B/C/D).
- Detección de insight prioritario y headline accionable por dataset.
- 2–3 métricas de soporte con delta vs ventana previa, color por `direction`.
- Funnel con tasas por paso y delta de ventana.
- Vista secundaria con todas las métricas (grid o tabla con sparkline).
- Manejo de `null` correcto en cómputo y render.
- README de 1 página + estructura de video de 3 min.

### 8.2 OUT — para "Segunda iteración" (documentado en README)

- Tests automatizados completos.
- Filtros temporales custom (rango arbitrario).
- Drill-down por métrica (vista detalle de cada métrica).
- Comparación lado a lado entre datasets.
- Persistencia de preferencias en localStorage.
- Exportar PDF / link compartible.
- Tematización dark/light explícita (un solo tema y suficiente).
- Mobile fino (sólo desktop/tablet en v1).

## 9. Entregables del proceso

### 9.1 README (1 página)

Sólo dos secciones, según pide el enunciado:
- **Decisiones técnicas** — qué se eligió y por qué (stack, abstracciones clave, módulo de insights).
- **Segunda iteración** — qué quedó fuera y por qué.

### 9.2 Video (máximo 3 min, sin edición)

Guion:
1. **Demo (60s)**: arrancar en Dataset A → mostrar headline "stale pile creciendo". Cambiar a Dataset D → mostrar headline "tiempo de respuesta degradándose". Verbalizar: *"misma app, distinto foco según los datos."*
2. **Walk-through del código (90s)**: abrir `src/insights/detect.ts` (función que decide el insight prioritario). Explicar las reglas, por qué se separó de la UI, cómo `direction` y ventanas viven en utilidades puras.
3. **Lo que dejé fuera (30s)**: drill-down por métrica + comparación A vs B lado a lado. Por qué: en 3h, priorizar la tesis (detector) sobre features.

## 10. Definition of Done

- App levanta con `npm run dev` sin errores.
- Cambiar entre A/B/C/D produce un headline distinto y consistente con la tabla §2.1.
- Cualquier métrica con `direction: lower_is_better` y delta positivo aparece en rojo, no verde.
- Días con métrica nula se renderizan como `—` y no contaminan promedios.
- Funnel calcula tasas con `sum/sum`, no `mean(mean)`.
- README (1 página) y video (≤3 min) listos.
- Repo público en GitHub con instrucciones para correrlo localmente.
