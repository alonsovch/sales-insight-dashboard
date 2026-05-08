import { useRef } from "react";
import type { DatasetName } from "@/data/types";

type DatasetSelectorProps = {
  datasets: readonly DatasetName[];
  selected: DatasetName;
  onSelect: (name: DatasetName) => void;
};

export default function DatasetSelector({
  datasets,
  selected,
  onSelect,
}: DatasetSelectorProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Why: Automatic Activation. Cambiar de dataset es O(1) (los 4 ya están en
  // memoria, sin fetch ni layout shift), por lo que mover foco con flechas
  // selecciona inmediatamente — el usuario obtiene feedback visual sin tener
  // que pulsar Enter. WAI-ARIA permite este patrón cuando el cambio de panel
  // es instantáneo.
  const focusAt = (index: number) => {
    const wrapped = (index + datasets.length) % datasets.length;
    const target = datasets[wrapped];
    if (target == null) return;
    tabRefs.current[wrapped]?.focus();
    onSelect(target);
  };

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    switch (event.key) {
      case "ArrowRight":
        event.preventDefault();
        focusAt(index + 1);
        break;
      case "ArrowLeft":
        event.preventDefault();
        focusAt(index - 1);
        break;
      case "Home":
        event.preventDefault();
        focusAt(0);
        break;
      case "End":
        event.preventDefault();
        focusAt(datasets.length - 1);
        break;
    }
  };

  return (
    <div
      role="tablist"
      aria-label="Seleccionar dataset"
      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1"
    >
      {datasets.map((name, index) => {
        const isSelected = name === selected;
        return (
          <button
            key={name}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            role="tab"
            type="button"
            id={`dataset-tab-${name}`}
            aria-selected={isSelected}
            aria-controls="dashboard-panel"
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(name)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={[
              "relative min-w-12 rounded-md px-4 py-1.5 text-sm transition",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50",
              isSelected
                ? "bg-white font-bold text-slate-900 shadow-sm ring-1 ring-slate-300 underline decoration-slate-900 decoration-2 underline-offset-4"
                : "font-medium text-slate-600 hover:text-slate-900",
            ].join(" ")}
          >
            <span className="sr-only">Dataset </span>
            {name}
          </button>
        );
      })}
    </div>
  );
}
