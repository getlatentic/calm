import { Picker } from "@/shared/components/ui/Picker";

import type { WalkthroughExample } from "./useWalkthroughExample";

import { PickerColumn } from "./StepParts";
import { pickerChoices } from "./walkthroughOptions";

/** The pickers beside the steps: lesson, then draw and learner when the lesson has several. */
export function WalkthroughControls({
  example,
}: {
  example: WalkthroughExample;
}) {
  const { lesson, draw, learner, update } = example;
  const choices = pickerChoices(example);
  const drawValue = String(draw);
  return (
    <PickerColumn>
      <Picker
        stacked
        label="Lesson"
        options={choices.lessonOptions}
        value={lesson.experiment_code}
        onChange={(code) => update({ lesson: code, learner: null })}
      />
      {choices.showDraws && (
        <Picker
          stacked
          label="Draw"
          options={choices.drawOptions}
          value={drawValue}
          onChange={(value) => update({ draw: Number(value) })}
        />
      )}
      {choices.showLearners && (
        <Picker
          stacked
          label="Learner"
          options={choices.learnerOptions}
          value={learner?.learner_id}
          onChange={(value) => update({ learner: value })}
        />
      )}
    </PickerColumn>
  );
}
