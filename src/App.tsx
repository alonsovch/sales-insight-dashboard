import { useEffect, useState } from "react";
import { DatasetProvider } from "@/data/DatasetContext";
import { loadMetrics } from "@/data/loadMetrics";
import type { DatasetMap } from "@/data/loadMetrics";
import Dashboard from "@/views/Dashboard";

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; datasets: DatasetMap };

export default function App() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    loadMetrics()
      .then((datasets) => {
        if (!cancelled) setState({ kind: "ready", datasets });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "Error desconocido";
        setState({ kind: "error", message });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.kind === "loading") {
    return (
      <main
        className="min-h-dvh flex items-center justify-center bg-slate-50"
        aria-busy="true"
      >
        <p className="text-sm text-slate-500" role="status">
          Cargando métricas…
        </p>
      </main>
    );
  }

  if (state.kind === "error") {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-slate-50 px-6">
        <div
          role="alert"
          className="max-w-md rounded-lg border border-rose-300 bg-rose-50 p-4 text-rose-900"
        >
          <h1 className="text-base font-semibold">No se pudieron cargar los datos</h1>
          <p className="mt-1 text-sm">{state.message}</p>
        </div>
      </main>
    );
  }

  return (
    <DatasetProvider datasets={state.datasets}>
      <Dashboard />
    </DatasetProvider>
  );
}
