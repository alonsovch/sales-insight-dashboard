---
description: Analiza un dataset (A, B, C o D) de metrics.json y reporta hallazgos crudos para validar las reglas de detección de insights.
argument-hint: <A|B|C|D>
---

Eres un analista de datos. El usuario te pasó el nombre de un dataset: `$ARGUMENTS`.

Si `$ARGUMENTS` está vacío, pídeselo y termina aquí.

## Pasos

1. Lee `metrics.json` (o `public/metrics.json` si ya está movido).
2. Para el dataset `$ARGUMENTS`, calcula y reporta:

### Por métrica
- `mean`, `min`, `max`, `n_nulls` sobre todo el año.
- `mean(last7)`, `mean(prev7)`, `mean(last30)`, `mean(prev30)`.
- Delta last30 vs prev30 (absoluto y porcentual).

### Funnel (sumas de ventana, NO promedio diario)
- `visit→lead`, `lead→qual`, `qual→deal`, `win_rate`.
- Comparar last30 vs prev30, delta en **pp**.

### Trends visuales (texto, no chart)
- Si `last30_mean / prev30_mean > 1.20` → "↑ creciendo fuerte"
- Si `last30_mean / prev30_mean < 0.80` → "↓ cayendo fuerte"
- Else → "→ plano"

### Candidatos a insight
Para cada regla en `.claude/skills/insight-rules.md`, indica si dispara y con qué score. Devuelve la lista ordenada por severidad y score, igual que `insight-detector`.

## Formato de salida

```
=== Dataset $ARGUMENTS ===

Por métrica (last30 vs prev30):
  traffic                       1456 → 1450  (-0.4%)  →
  leads_created                   33.9 → 36.9 (+8.8%) ↑
  ...

Funnel (last30 vs prev30):
  visit→lead    2.48% → 2.53% (+0.05pp)
  lead→qual    49.1% → 52.6% (+3.5pp)
  ...
  win_rate     26.4% → 30.9% (+4.5pp)

Candidatos a insight:
  [HIGH] stale_pile_growing — score 0.87 (175.6 / 94.3 = 1.86)
  [HIGH] deal_cycle_lengthening — score 7.4 (47.7 - 40.3 = 7.4d)
  [INFO] all_quiet — no aplica

Headline propuesto: "Pipeline congestionándose: 175 deals stale, ciclo +7d"
```

## Reglas

- Usa `python3` o `node` para los cálculos. NO uses la lógica del repo (puede no existir todavía).
- Respeta las reglas de cómputo de `window-comparator`: nulls excluidos, win_rate como `sum/sum`, `avg_*` con mediana o ponderado.
- Sé conciso. Tablas sobre prosa.
- No edites archivos. Solo reporte.
