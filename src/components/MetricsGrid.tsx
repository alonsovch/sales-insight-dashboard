import type { Dataset, MetricKey } from "@/data/types";
import { aggregateMetric } from "@/lib/aggregateMetric";
import { getWindow } from "@/lib/window";
import type { CurrentWindow } from "@/components/MetricCard";
import { MetricCard } from "@/components/MetricCard";

const PREV_OF: Record<CurrentWindow, "prev7" | "prev30" | "prev90"> = {
  last7: "prev7",
  last30: "prev30",
  last90: "prev90",
};

type MetricsGridProps = {
  dataset: Dataset;
  excludeKeys?: ReadonlySet<MetricKey>;
  window?: CurrentWindow;
};

export default function MetricsGrid({
  dataset,
  excludeKeys,
  window: windowName = "last30",
}: MetricsGridProps) {
  const skip = excludeKeys ?? new Set<MetricKey>();
  const visibleDefs = dataset.metadata.metrics.filter((m) => !skip.has(m.key));
  if (visibleDefs.length === 0) return null;

  const previousName = PREV_OF[windowName];
  const currentWin = getWindow(dataset.days, windowName);
  const previousWin = getWindow(dataset.days, previousName);

  return (
    <section aria-labelledby="metrics-grid-heading" className="mt-2">
      <h2
        id="metrics-grid-heading"
        className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
      >
        Resto de métricas
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleDefs.map((def) => (
          <MetricCard
            key={def.key}
            metricDef={def}
            current={aggregateMetric(currentWin, def.key)}
            previous={aggregateMetric(previousWin, def.key)}
            window={{ current: windowName, previous: previousName }}
            trendDays={currentWin}
          />
        ))}
      </div>
    </section>
  );
}
