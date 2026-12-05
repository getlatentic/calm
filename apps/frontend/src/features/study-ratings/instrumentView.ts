import type { InstrumentCriterion, StudyInstrument } from "./types";

export function scaleSummary(instrument: StudyInstrument, comparative: boolean): string {
  if (comparative) {
    return `Each criterion was marked once on: ${instrument.comparison.join(" · ")}.`;
  }
  const scale = instrument.scale.map(([score, meaning]) => `${score} — ${meaning}`).join("; ");
  return `Each criterion was scored 1 to 5: ${scale}.`;
}

export type ScaleGuideView =
  { better: string; kind: "better" } | { descriptors: string[]; kind: "descriptors" } | { kind: "none" };

/** What explains a criterion's scale: its descriptors, or what "better" means when raters compare. */
export function scaleGuideView(criterion: InstrumentCriterion, comparative: boolean): ScaleGuideView {
  if (!comparative) {
    return { kind: "descriptors", descriptors: criterion.descriptors };
  }
  return criterion.better ? { kind: "better", better: criterion.better } : { kind: "none" };
}

export function numbered<T>(items: readonly T[]): { item: T; ordinal: number }[] {
  return items.map((item, index) => ({ item, ordinal: index + 1 }));
}
