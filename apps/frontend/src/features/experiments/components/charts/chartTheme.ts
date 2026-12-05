/** Shared chart palette, from the Graspy brand tokens in styles/globals.css. */
export const CHART = {
  accent: "#2893c8",
  accentBright: "#5fb0d6",
  accentDeep: "#185974",
  info: "#284283",
  success: "#3fae3f",
  warning: "#a8791f",
  danger: "#c0392b",
  ink: "#12232e",
  muted: "#5a6672",
  line: "#e5e9ee",
  surface: "#ffffff",
} as const;

/** Ordered series palette for grouped bars / multiple lines. */
export const SERIES = [CHART.accent, CHART.info, CHART.success, CHART.accentDeep, CHART.warning];

/** Short human labels for the H1 rubric dimension ids (for grouped-bar legends). */
export const H1_DIMENSION_LABELS: Record<string, string> = {
  objective_curriculum_alignment: "Objective/curriculum",
  taught_lesson_alignment: "Taught-lesson alignment",
  scope_conceptual_correctness: "Scope/correctness",
  clarity_usefulness: "Clarity/usefulness",
};

/** Short human labels for the source-grounding audit criterion ids. */
export const AUDIT_CRITERION_LABELS: Record<string, string> = {
  source_relevance: "Source relevance",
  support_sufficiency: "Support sufficiency",
  faithfulness: "Faithfulness",
  scope_correctness: "Scope correctness",
};

/** A readable label for any id, falling back to a title-cased form. */
export const labelFor = (map: Record<string, string>, id: string): string =>
  map[id] ?? id.replace(/_/g, " ");

/** A tooltip value to two digits. */
export const formatTooltipValue = (value: unknown): string => Number(value).toFixed(2);

/** The series colour for the nth series; the palette repeats when there are more series. */
export const seriesColor = (index: number): string => SERIES[index % SERIES.length];

/** A gain is drawn in the accent, a loss in the danger colour. */
export const deltaColor = (delta: number): string => (delta >= 0 ? CHART.accent : CHART.danger);

/** The data key of the nth learner's line in the paired chart. */
export const learnerSeriesKey = (index: number): string => `Learner ${index + 1}`;
