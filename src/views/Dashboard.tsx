import { useMemo } from "react";
import DatasetSelector from "@/components/DatasetSelector";
import { Funnel } from "@/components/Funnel";
import InsightHeadline from "@/components/InsightHeadline";
import MetricsGrid from "@/components/MetricsGrid";
import { useDatasetContext } from "@/data/DatasetContext";
import type { DatasetName, MetricKey } from "@/data/types";
import { detectInsights } from "@/insights/detect";
import { formatWindowPair } from "@/lib/format";

const DATASETS: readonly DatasetName[] = ["A", "B", "C", "D"];

const FUNNEL_WINDOW = { current: "last30", previous: "prev30" } as const;
const FUNNEL_WINDOW_LABEL = formatWindowPair(
  FUNNEL_WINDOW.current,
  FUNNEL_WINDOW.previous,
);

export default function Dashboard() {
  const { datasets, selected, selectDataset } = useDatasetContext();
  const dataset = datasets[selected];

  const insights = useMemo(() => detectInsights(dataset), [dataset]);
  const headline = insights[0];

  const excludeKeys = useMemo<ReadonlySet<MetricKey>>(
    () => new Set(headline?.supportingMetrics.map((s) => s.key) ?? []),
    [headline],
  );

  return (
    <div className="min-h-dvh bg-slate-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Reporte ejecutivo
            </p>
            <p className="text-lg font-semibold text-slate-900">
              Foco del día por dataset
            </p>
          </div>
          <DatasetSelector
            datasets={DATASETS}
            selected={selected}
            onSelect={selectDataset}
          />
        </header>

        <section
          id="dashboard-panel"
          role="tabpanel"
          aria-labelledby={`dataset-tab-${selected}`}
          className="flex flex-col gap-6"
        >
          {headline && (
            <InsightHeadline
              insight={headline}
              metricDefs={dataset.metadata.metrics}
            />
          )}
          <Funnel
            days={dataset.days}
            window={FUNNEL_WINDOW}
            windowLabel={FUNNEL_WINDOW_LABEL}
          />
          <MetricsGrid
            dataset={dataset}
            excludeKeys={excludeKeys}
            window="last30"
          />
        </section>
      </div>
    </div>
  );
}
