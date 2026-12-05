import type { ReactNode } from "react";

import { Input } from "@/shared/components/ui/input";
import { Row } from "@/shared/components/ui/Layout";
import { RichContentEditor } from "@/shared/components/ui/RichContentEditor";
import { TextButton } from "@/shared/components/ui/TextButton";

import type { ObjectiveDraft, WorkedExampleStepDraft } from "../manualDraft";

import { type StepKey, workedExampleEditsOf } from "../lib/workedExampleEdits";
import { Field, FieldLabel, FieldName } from "./ManualFields";

function StepBox({ children }: { children: ReactNode }) {
  return <div className="space-y-1 border-l-2 border-border pl-3">{children}</div>;
}

/** One step of the worked example: its label, and what happens in it. */
function WorkedStep({
  step,
  onField,
  onRemove,
}: {
  onField: (key: StepKey, value: string) => void;
  onRemove: () => void;
  step: WorkedExampleStepDraft;
}) {
  return (
    <StepBox>
      <Row between>
        <Input
          className="h-7 max-w-[140px] px-2 py-1 text-xs md:text-xs"
          placeholder="Step 1"
          value={step.label}
          onChange={(event) => onField("label", event.target.value)}
        />
        <TextButton compact tone="remove" onClick={onRemove}>
          remove step
        </TextButton>
      </Row>
      <RichContentEditor
        placeholder="What happens in this step"
        rows={2}
        value={step.content}
        onChange={(text) => onField("content", text)}
      />
    </StepBox>
  );
}

/** The worked example of a procedure or representation objective: a problem, its steps, its answer. */
export function WorkedExampleEditor({
  objective,
  onChange,
}: {
  objective: ObjectiveDraft;
  onChange: (next: ObjectiveDraft) => void;
}) {
  const { workedExample } = objective;
  const edits = workedExampleEditsOf(objective, onChange);

  return (
    <section className="space-y-3 border-t border-border pt-3">
      <FieldLabel>Worked example</FieldLabel>
      <RichContentEditor
        placeholder="Problem statement"
        rows={2}
        value={workedExample.problem}
        onChange={edits.setProblem}
      />
      {workedExample.steps.map((step, stepIndex) => (
        <WorkedStep
          key={stepIndex}
          step={step}
          onField={(key, value) => edits.setStep(stepIndex, key, value)}
          onRemove={() => edits.removeStep(stepIndex)}
        />
      ))}
      <TextButton compact tone="add" onClick={edits.addStep}>
        + add step
      </TextButton>
      <Field>
        <FieldName>Final answer</FieldName>
        <RichContentEditor
          placeholder="Final answer"
          rows={1}
          value={workedExample.finalAnswer}
          onChange={edits.setFinalAnswer}
        />
      </Field>
    </section>
  );
}
