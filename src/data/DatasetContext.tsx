import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import type { DatasetName } from "./types";
import type { DatasetMap } from "./loadMetrics";

type DatasetContextValue = {
  datasets: DatasetMap;
  selected: DatasetName;
  selectDataset: (name: DatasetName) => void;
};

const DatasetContext = createContext<DatasetContextValue | null>(null);

type ProviderProps = {
  datasets: DatasetMap;
  initial?: DatasetName;
  children: ReactNode;
};

export function DatasetProvider({ datasets, initial = "A", children }: ProviderProps) {
  const [selected, setSelected] = useState<DatasetName>(initial);
  return (
    <DatasetContext.Provider value={{ datasets, selected, selectDataset: setSelected }}>
      {children}
    </DatasetContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDatasetContext(): DatasetContextValue {
  const ctx = useContext(DatasetContext);
  if (!ctx) {
    throw new Error("useDatasetContext debe usarse dentro de <DatasetProvider>");
  }
  return ctx;
}
