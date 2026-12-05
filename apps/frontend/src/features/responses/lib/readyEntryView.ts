import type { OnBehalfContext } from "../api/onBehalf";

import { rosterLine, saveErrorMessage, studentChoiceValue, studentOptions } from "./entryFacts";
import { resolveEntryFollowUp } from "./entryViews";

type Learner = { full_name: string; student_id: string; };

/** What the loaded on-behalf page shows: the student picker, who the entry form is for, and the saved-error text. */
export function readyEntryView(input: {
  available: Learner[];
  context: OnBehalfContext | undefined;
  learners: Learner[];
  saveError: unknown;
  selected: Learner | undefined;
  selectedStudentId: string;
}) {
  const { context, learners, available, selected } = input;
  const items = context?.items ?? [];
  const followUp = resolveEntryFollowUp({
    hasSelected: Boolean(selected),
    availableCount: available.length,
    learnerCount: learners.length,
  });
  return {
    items,
    objectives: context?.objectives ?? [],
    formStudent: followUp === "form" ? selected : undefined,
    allRecorded: followUp === "allRecorded",
    options: studentOptions(available),
    pickedValue: studentChoiceValue(input.selectedStudentId),
    roster: rosterLine({
      availableCount: available.length,
      learnerCount: learners.length,
      itemCount: items.length,
    }),
    saveError: saveErrorMessage(input.saveError),
  };
}
