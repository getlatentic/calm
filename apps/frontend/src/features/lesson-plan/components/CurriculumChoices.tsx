import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";

import type { CurriculumChoice, UnmappedObjective } from "../api/reusePlan";
import { Card, CardContent } from "@/shared/components/ui/card";

/** For each lesson objective with no curriculum objective yet, choose one of this lesson's. */
export function CurriculumChoices({
  unmapped,
  choices,
  chosen,
  onChoose,
}: {
  unmapped: UnmappedObjective[];
  choices: CurriculumChoice[];
  chosen: Record<string, string>;
  onChoose: (lessonObjectiveId: string, curriculumObjectiveId: string) => void;
}) {
  return (
    <Card as="section" className="[--card-spacing:--spacing(5)]"><CardContent className="space-y-3">
      <h2 className="text-base font-semibold text-foreground">
        Which curriculum objective does each objective serve?
      </h2>
      <p className="text-sm text-muted-foreground">
        This lesson has more than one curriculum objective, so the plan&apos;s
        objectives need one each.
      </p>
      <ul className="space-y-3">
        {unmapped.map((objective) => (
          <li key={objective.lesson_objective_id} className="space-y-1">
            <Label
              htmlFor={`choice-${objective.lesson_objective_id}`}
              className="block font-normal leading-normal text-foreground"
            >
              {objective.objective_text || objective.lesson_objective_id}
            </Label>
            <OptionSelect
              id={`choice-${objective.lesson_objective_id}`}
              placeholder="Choose one"
              value={chosen[objective.lesson_objective_id] ?? null}
              onValueChange={(value) =>
                onChoose(objective.lesson_objective_id, value)
              }
              options={choices.map((choice) => ({
                value: choice.curriculum_objective_id,
                label: choice.objective_text || choice.curriculum_objective_id,
              }))}
            />
          </li>
        ))}
      </ul>
    </CardContent></Card>
  );
}
