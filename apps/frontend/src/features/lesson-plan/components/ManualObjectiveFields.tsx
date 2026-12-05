import { useId } from "react";

import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { RichContentEditor } from "@/shared/components/ui/RichContentEditor";

import type { CurriculumObjectiveOption, KcType, ObjectiveDraft } from "../manualDraft";

import { Field, FieldGrid, FieldLabelFor, FieldName, LabelledField } from "./ManualFields";

/** Stands for "not mapped yet" in the select, whose values cannot be empty. */
const UNMAPPED = "none";

/** The select's value for a stored curriculum objective id, which is "" until mapped. */
const selectValueOf = (curriculumObjectiveId: string) =>
  curriculumObjectiveId === "" ? UNMAPPED : curriculumObjectiveId;

const storedIdOf = (selectValue: string) =>
  selectValue === UNMAPPED ? "" : selectValue;

const KC_TYPES: { label: string; value: KcType; }[] = [
  { value: "concept", label: "Concept (definition / idea)" },
  { value: "procedure", label: "Procedure (step-by-step method)" },
  {
    value: "representation",
    label: "Representation (diagram / number line / table)",
  },
];

type FieldsProps = {
  objective: ObjectiveDraft;
  patch: (next: Partial<ObjectiveDraft>) => void;
};

/** Which curriculum objective the lesson objective serves. */
export function CurriculumField({
  objective,
  patch,
  curriculumOptions,
}: FieldsProps & { curriculumOptions: CurriculumObjectiveOption[] }) {
  const id = useId();
  const options = [
    { value: UNMAPPED, label: "— map to a curriculum objective —" },
    ...curriculumOptions.map((option) => ({
      value: option.curriculum_objective_id,
      label: `${option.objective_order}. ${option.objective_text}`,
    })),
  ];
  return (
    <Field>
      <FieldLabelFor htmlFor={`${id}-curriculum`}>
        Curriculum objective it serves
      </FieldLabelFor>
      <OptionSelect
        id={`${id}-curriculum`}
        options={options}
        value={selectValueOf(objective.curriculumObjectiveId)}
        onValueChange={(value) => patch({ curriculumObjectiveId: storedIdOf(value) })}
      />
    </Field>
  );
}

/** The kind of knowledge the objective is, and the specific skill or idea it focuses on. */
export function KnowledgeFields({ objective, patch }: FieldsProps) {
  const id = useId();
  return (
    <FieldGrid>
      <Field>
        <FieldLabelFor htmlFor={`${id}-type`}>Type</FieldLabelFor>
        <OptionSelect
          id={`${id}-type`}
          options={KC_TYPES}
          value={objective.kcType}
          onValueChange={(value) => patch({ kcType: value as KcType })}
        />
      </Field>
      <LabelledField>
        <FieldName>Focus — the specific skill or idea</FieldName>
        <Input
          value={objective.kcFocus}
          onChange={(event) => patch({ kcFocus: event.target.value })}
        />
      </LabelledField>
    </FieldGrid>
  );
}

/** The practice question and its answer. */
export function PracticeFields({ objective, patch }: FieldsProps) {
  return (
    <FieldGrid>
      <Field>
        <FieldName>Practice question</FieldName>
        <RichContentEditor
          rows={2}
          value={objective.practice.question}
          onChange={(text) =>
            patch({ practice: { ...objective.practice, question: text } })
          }
        />
      </Field>
      <Field>
        <FieldName>Practice answer</FieldName>
        <RichContentEditor
          rows={2}
          value={objective.practice.answer}
          onChange={(text) =>
            patch({ practice: { ...objective.practice, answer: text } })
          }
        />
      </Field>
    </FieldGrid>
  );
}
