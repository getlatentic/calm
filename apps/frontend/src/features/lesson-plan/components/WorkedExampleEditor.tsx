import type { ReactNode } from "react";

import { Input } from "@/shared/components/ui/input";
import { Row } from "@/shared/components/ui/Layout";
import { RichContentEditor } from "@/shared/components/ui/RichContentEditor";
import { TextButton } from "@/shared/components/ui/TextButton";

import { workedExampleEditsOf, type StepKey } from "../lib/workedExampleEdits";
import type { ObjectiveDraft, WorkedExampleStepDraft } from "../manualDraft";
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
  step: WorkedExampleStepDraft;
  onField: (key: StepKey, value: string) => void;
  onRemove: () => void;
}) {
  return (
    <StepBox>
      <Row between>
        <Input
          className="h-7 max-w-[140px] px-2 py-1 text-xs md:text-xs"
          value={step.label}
          onChange={(event) => onField("label", event.target.value)}
          placeholder="Step 1"
        />
        <TextButton tone="remove" compact onClick={onRemove}>
          remove step
        </TextButton>
      </Row>
      <RichContentEditor
        value={step.content}
        onChange={(text) => onField("content", text)}
        rows={2}
        placeholder="What happens in this step"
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
        value={workedExample.problem}
        onChange={edits.setProblem}
        rows={2}
        placeholder="Problem statement"
      />
      {workedExample.steps.map((step, stepIndex) => (
        <WorkedStep
          key={stepIndex}
          step={step}
          onField={(key, value) => edits.setStep(stepIndex, key, value)}
          onRemove={() => edits.removeStep(stepIndex)}
        />
      ))}
      <TextButton tone="add" compact onClick={edits.addStep}>
        + add step
      </TextButton>
      <Field>
        <FieldName>Final answer</FieldName>
        <RichContentEditor
          value={workedExample.finalAnswer}
          onChange={edits.setFinalAnswer}
          rows={1}
          placeholder="Final answer"
        />
      </Field>
    </section>
  );
}
