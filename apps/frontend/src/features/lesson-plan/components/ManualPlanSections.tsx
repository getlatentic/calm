import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Row } from "@/shared/components/ui/Layout";
import { RichContentEditor } from "@/shared/components/ui/RichContentEditor";
import { Textarea } from "@/shared/components/ui/textarea";

import {
  emptyObjectiveDraft,
  type CurriculumObjectiveOption,
  type ManualPlanDraft,
} from "../manualDraft";
import { removeAt, replaceAt } from "../lib/listEdit";
import { Field, FieldLabel, FieldName, ManualCard } from "./ManualFields";
import { ManualObjectiveCard } from "./ManualObjectiveCard";
import { StringListField } from "./StringListField";

type SectionProps = {
  draft: ManualPlanDraft;
  patch: (next: Partial<ManualPlanDraft>) => void;
};

export function IntroCard({ draft, patch }: SectionProps) {
  return (
    <ManualCard spacing={3}>
      <FieldLabel>Introduction</FieldLabel>
      <Input
        value={draft.intro.title}
        placeholder="Intro title"
        onChange={(event) =>
          patch({ intro: { ...draft.intro, title: event.target.value } })
        }
      />
      <RichContentEditor
        value={draft.intro.content}
        onChange={(text) => patch({ intro: { ...draft.intro, content: text } })}
        rows={2}
        placeholder="How the lesson opens / prior knowledge activated"
      />
    </ManualCard>
  );
}

export function ObjectivesCard({
  draft,
  patch,
  curriculumOptions,
}: SectionProps & { curriculumOptions: CurriculumObjectiveOption[] }) {
  return (
    <ManualCard spacing={4}>
      <Row between>
        <FieldLabel>Objectives</FieldLabel>
        <Button
          variant="secondary"
          onClick={() =>
            patch({
              objectives: [...draft.objectives, emptyObjectiveDraft()],
            })
          }
        >
          + Add objective
        </Button>
      </Row>
      {draft.objectives.map((objective, index) => (
        <ManualObjectiveCard
          key={index}
          entry={{ objective, index }}
          curriculumOptions={curriculumOptions}
          onChange={(next) =>
            patch({ objectives: replaceAt(draft.objectives, index, next) })
          }
          onRemove={() =>
            patch({ objectives: removeAt(draft.objectives, index) })
          }
        />
      ))}
    </ManualCard>
  );
}

export function EvaluationSummaryCard({ draft, patch }: SectionProps) {
  return (
    <ManualCard spacing={2}>
      <FieldName>Evaluation summary</FieldName>
      <Textarea
        rows={2}
        value={draft.evaluationSummary}
        onChange={(event) => patch({ evaluationSummary: event.target.value })}
      />
    </ManualCard>
  );
}

export function ListFieldsCard({ draft, patch }: SectionProps) {
  return (
    <ManualCard spacing={5}>
      <Field>
        <StringListField
          label="Common misconceptions to address while teaching"
          items={draft.misconceptions}
          onChange={(items) => patch({ misconceptions: items })}
        />
      </Field>
      <StringListField
        label="Instructional materials"
        items={draft.instructionalMaterials}
        onChange={(items) => patch({ instructionalMaterials: items })}
      />
      <StringListField
        label="Entry behaviour"
        items={draft.entryBehaviour}
        onChange={(items) => patch({ entryBehaviour: items })}
      />
      <StringListField
        label="References"
        items={draft.references}
        onChange={(items) => patch({ references: items })}
      />
    </ManualCard>
  );
}
