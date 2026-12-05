import type { DiagnosticItem, PlanObjective } from "./class-test-types";

import { nonEmpty } from "../text/nonEmpty";
import { humaniseMisconceptionCode } from "./misconception";
import { objectiveLabel } from "./objectiveLabel";

export type ObjectiveGroup = {
  entries: { index: number; item: DiagnosticItem }[];
  objectiveId: string;
};

/** How the class test is laid out: nothing yet, every item in a list, or an objective at a time. */
export type ClassTestView = { groups: ObjectiveGroup[]; kind: "paged" } | { kind: "empty" } | { kind: "list" };

export function groupByObjective(items: readonly DiagnosticItem[]): ObjectiveGroup[] {
  const groups = new Map<string, ObjectiveGroup>();
  items.forEach((item, index) => {
    const key = item.lesson_objective_id;
    const group = groups.get(key) ?? { objectiveId: key, entries: [] };
    group.entries.push({ item, index });
    groups.set(key, group);
  });
  return [...groups.values()];
}

export function classTestView(items: readonly DiagnosticItem[], paged: boolean): ClassTestView {
  if (items.length === 0) {
    return { kind: "empty" };
  }
  if (paged) {
    return { kind: "paged", groups: groupByObjective(items) };
  }
  return { kind: "list" };
}

/** The heading of an objective's page: how the plan names the objective, or "Questions". */
export function objectiveHeading(objectives: PlanObjective[], objectiveId: string): string {
  return objectiveLabel(objectives, objectiveId) ?? "Questions";
}

/** An item's React key: its id, or its place where the item was saved without one. */
export function itemKey(item: DiagnosticItem, index: number): string {
  return nonEmpty(item.item_id, `item-${index}`);
}

/** An item's title: "Q3", and the objective it tests when the page does not already say. */
export function itemTitle({
  item,
  index,
  objectives,
  showObjective,
}: {
  index: number;
  item: DiagnosticItem;
  objectives: PlanObjective[];
  showObjective: boolean;
}): string {
  const objective = showObjective ? objectiveLabel(objectives, item.lesson_objective_id) : "";
  return [`Q${index + 1}`, objective].filter(Boolean).join(" · ");
}

/** One answer option as it is drawn: whether it is the key, and the misconception its distractor tests. */
export type OptionView = {
  correct: boolean;
  hasMisconception: boolean;
  key: string;
  misconception: string;
  text: string;
};

export function optionViews(item: DiagnosticItem): OptionView[] {
  return Object.entries(item.options).map(([key, text]) => {
    const code = item.distractor_misconceptions?.[key];
    return {
      key,
      text,
      correct: key === item.correct_option,
      hasMisconception: Boolean(code),
      misconception: code ? humaniseMisconceptionCode(code) : "",
    };
  });
}
