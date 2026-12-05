import { nonEmpty } from "@/shared/lib/nonEmpty";

import type { KnowledgeComponentOption, ManualClassworkObjective } from "./api/manualClasswork";

// A Select item cannot carry an empty value, so "not chosen" uses this one.
const NONE = "none";

/** The value a select shows for a draft field; an empty one shows "not chosen". */
export const selectValue = (draft: string): string => draft || NONE;

/** The draft's value for what a select reports. */
export const toDraft = (selected: string): string => (selected === NONE ? "" : selected);

export const DIFFICULTIES = [
  { value: NONE, label: "—" },
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

export function objectiveOptions(objectives: ManualClassworkObjective[]): { label: string; value: string }[] {
  return [
    { value: NONE, label: "— tag to a lesson objective —" },
    ...objectives.map((objective) => ({
      value: objective.lesson_objective_id,
      label: nonEmpty(objective.objective_text) ?? objective.lesson_objective_id,
    })),
  ];
}

export function knowledgeComponentOptions(
  knowledgeComponents: KnowledgeComponentOption[],
): { label: string; value: string }[] {
  return [
    { value: NONE, label: "— none —" },
    ...knowledgeComponents.map((kc) => ({ value: kc.id, label: `${kc.kc_code} — ${kc.description}` })),
  ];
}
