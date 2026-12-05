import type { WalkthroughExample } from "./useWalkthroughExample";

type PickerOption = { label: string; value: string; };

/** What the three pickers offer for an example; the draw and learner pickers show only when there is a choice. */
export type PickerChoices = {
  drawOptions: PickerOption[];
  learnerOptions: PickerOption[];
  lessonOptions: PickerOption[];
  showDraws: boolean;
  showLearners: boolean;
};

export function pickerChoices({ lessons, record }: WalkthroughExample): PickerChoices {
  return {
    lessonOptions: lessons.map((each) => ({
      value: each.experiment_code,
      label: each.lesson_title ?? each.experiment_code,
    })),
    drawOptions: record.draws.map((each) => ({ value: String(each), label: `Draw ${each}` })),
    learnerOptions: record.learners.map((each) => ({
      value: each.learner_id,
      label: `${each.learner_name ?? each.learner_id} · ${each.focal_type}`,
    })),
    showDraws: record.draws.length > 1,
    showLearners: record.learners.length > 0,
  };
}
