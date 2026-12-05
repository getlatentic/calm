import { Card, CardContent } from "@/shared/components/ui/card";
import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { MutedText } from "@/shared/components/ui/Text";

import type { CurriculumChoice, UnmappedObjective } from "../api/reusePlan";

import { ChoiceItem, ChoiceList } from "./ChoiceParts";

type ChoiceRowData = { id: string; label: string; value: null | string };

function ObjectiveChoice({
  row,
  options,
  onChoose,
}: {
  onChoose: (lessonObjectiveId: string, curriculumObjectiveId: string) => void;
  options: { label: string; value: string; }[];
  row: ChoiceRowData;
}) {
  const { id, label, value } = row;
  return (
    <ChoiceItem>
      <Label className="block font-normal leading-normal text-foreground" htmlFor={`choice-${id}`}>
        {label}
      </Label>
      <OptionSelect
        id={`choice-${id}`}
        options={options}
        placeholder="Choose one"
        value={value}
        onValueChange={(next) => onChoose(id, next)}
      />
    </ChoiceItem>
  );
}

/** For each lesson objective with no curriculum objective yet, choose one of this lesson's. */
export function CurriculumChoices({
  unmapped,
  choices,
  chosen,
  onChoose,
}: {
  choices: CurriculumChoice[];
  chosen: Record<string, string>;
  onChoose: (lessonObjectiveId: string, curriculumObjectiveId: string) => void;
  unmapped: UnmappedObjective[];
}) {
  const options = choices.map((choice) => ({
    value: choice.curriculum_objective_id,
    label: choice.objective_text || choice.curriculum_objective_id,
  }));
  const rows = unmapped.map((objective) => ({
    id: objective.lesson_objective_id,
    label: objective.objective_text || objective.lesson_objective_id,
    value: chosen[objective.lesson_objective_id] ?? null,
  }));
  return (
    <Card as="section" className="[--card-spacing:--spacing(5)]">
      <CardContent className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          Which curriculum objective does each objective serve?
        </h2>
        <MutedText>
          This lesson has more than one curriculum objective, so the plan&apos;s
          objectives need one each.
        </MutedText>
        <ChoiceList>
          {rows.map((row) => (
            <ObjectiveChoice key={row.id} options={options} row={row} onChoose={onChoose} />
          ))}
        </ChoiceList>
      </CardContent>
    </Card>
  );
}
