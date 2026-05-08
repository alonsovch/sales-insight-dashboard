import type { Direction } from "@/data/types";

export type DeltaSeverity = "positive" | "neutral" | "negative";

export function severityOfDelta(
  direction: Direction,
  delta: number | null,
): DeltaSeverity {
  if (delta == null || delta === 0) return "neutral";
  const isImprovement = direction === "higher_is_better" ? delta > 0 : delta < 0;
  return isImprovement ? "positive" : "negative";
}

const SEVERITY_CLASSES: Record<DeltaSeverity, { text: string; pill: string }> = {
  positive: { text: "text-emerald-600", pill: "bg-emerald-50 text-emerald-700" },
  negative: { text: "text-rose-600", pill: "bg-rose-50 text-rose-700" },
  neutral: { text: "text-slate-500", pill: "bg-slate-50 text-slate-600" },
};

export function severityClasses(severity: DeltaSeverity): {
  text: string;
  pill: string;
} {
  return SEVERITY_CLASSES[severity];
}

// Why: el ícono refleja mejora/empeora, no la dirección numérica del delta.
// Para lower_is_better, ↑ significa que la métrica mejoró (el número bajó).
const SEVERITY_ICONS: Record<DeltaSeverity, string> = {
  positive: "↑",
  negative: "↓",
  neutral: "→",
};

export function severityIcon(severity: DeltaSeverity): string {
  return SEVERITY_ICONS[severity];
}

const SEVERITY_LABELS: Record<DeltaSeverity, string> = {
  positive: "mejora",
  negative: "empeora",
  neutral: "estable",
};

export function severityLabel(severity: DeltaSeverity): string {
  return SEVERITY_LABELS[severity];
}
