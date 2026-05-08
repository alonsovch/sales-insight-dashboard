---
description: Arranca dev server y valida con chrome-devtools que la app responde correctamente al cambiar entre los 4 datasets.
---

Vas a verificar que la app cumple con la tesis: cambiar de dataset produce un headline distinto y consistente con el PRD §2.1.

## Pasos

### 1. Asegurar dev server
- Si no hay dev server corriendo, arranca con `npm run dev` en background.
- Espera a que Vite reporte la URL (típicamente `http://localhost:5173`).

### 2. Abrir la app
- Usa `chrome-devtools` para navegar a la URL.
- Toma un snapshot del DOM y un screenshot.

### 3. Validar dataset por dataset

Para cada dataset (A, B, C, D):

1. Click/cambia el selector de dataset.
2. Espera a que la UI actualice.
3. Toma screenshot del headline + métricas de soporte visibles.
4. Compara contra la tabla del PRD §2.1:

| Dataset | Headline esperado |
|---|---|
| A | algo sobre "stale" / "pipeline" / "deal cycle creciendo" |
| B | "sin alertas" / "día tranquilo" / equivalente |
| C | algo sobre "win rate" mejorando / "cerrando mejor" |
| D | algo sobre "respuesta lenta" / "response time" |

### 4. Validaciones de detalle

Para cualquier dataset:
- ¿Las métricas con `direction: lower_is_better` y delta positivo aparecen en color de alerta (rojo)?
- ¿Días con valor null se renderizan como `—` (no `0`)?
- ¿El selector de dataset es accesible por teclado?
- ¿Hay errores en consola del navegador? (`messages` en chrome-devtools)
- ¿Hay warnings de React? (key duplicadas, hooks fuera de orden, etc.)

### 5. Reporte

Devuelve:

```
== Verificación app ==

Dataset A: ✅/❌ headline correcto
  esperado: pipeline congestionado
  obtenido: "<headline real>"

Dataset B: ✅/❌
...

Errores en consola: [lista]
Warnings React: [lista]
A11y: [lista]

== Veredicto: ✅ PASA / ❌ FALLA ==
```

## Reglas

- NO declares la app terminada si algún dataset no cumple.
- Si el headline es genérico ("Resumen del día") en todos los datasets, la tesis del producto está rota — flagealo como BLOQUEANTE.
- Si la consola tiene errores, devuélvelos textuales.
- No edites código; solo verifica.
