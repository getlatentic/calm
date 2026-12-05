import { RichContentEditor } from "@/shared/components/ui/RichContentEditor";
import { Textarea } from "@/shared/components/ui/textarea";

import type { CurriculumObjectiveOption, ObjectiveDraft } from "../manualDraft";

import { Field, FieldName, LabelledField } from "./ManualFields";
import { CurriculumField, KnowledgeFields, PracticeFields } from "./ManualObjectiveFields";
import { ObjectiveBox, ObjectiveHeading } from "./ObjectiveParts";
import { WorkedExampleEditor } from "./WorkedExampleEditor";

/** The objective being edited and its place in the plan's list. */
export type ObjectiveEntry = { index: number; objective: ObjectiveDraft; };

/**
 * Edit one lesson objective and its instructional content. A concept objective
 * needs only an explanation; a procedure/representation objective also captures a
 * worked example. A practice item is always captured (it drives the evaluation
 * step). Content fields take Markdown + LaTeX via the MathLive-backed editor.
 */
export function ManualObjectiveCard({
  entry,
  curriculumOptions,
  onChange,
  onRemove,
}: {
  curriculumOptions: CurriculumObjectiveOption[];
  entry: ObjectiveEntry;
  onChange: (next: ObjectiveDraft) => void;
  onRemove: () => void;
}) {
  const { objective, index } = entry;
  const patch = (next: Partial<ObjectiveDraft>) =>
    onChange({ ...objective, ...next });
  const displayNumber = index + 1;
  const needsWorkedExample = objective.kcType !== "concept";

  return (
    <ObjectiveBox>
      <ObjectiveHeading number={displayNumber} onRemove={onRemove} />
      <CurriculumField curriculumOptions={curriculumOptions} objective={objective} patch={patch} />

      <LabelledField>
        <FieldName>Objective — what the learner will be able to do</FieldName>
        <Textarea
          rows={2}
          value={objective.objectiveText}
          onChange={(event) => patch({ objectiveText: event.target.value })}
        />
      </LabelledField>

      <KnowledgeFields objective={objective} patch={patch} />

      <Field>
        <FieldName>Explanation</FieldName>
        <RichContentEditor
          placeholder="Explain the idea. Use $…$ for maths, e.g. $3 \times 10 = 30$."
          rows={3}
          value={objective.explanation}
          onChange={(text) => patch({ explanation: text })}
        />
      </Field>

      {needsWorkedExample && (
        <WorkedExampleEditor objective={objective} onChange={onChange} />
      )}

      <PracticeFields objective={objective} patch={patch} />
    </ObjectiveBox>
  );
}
