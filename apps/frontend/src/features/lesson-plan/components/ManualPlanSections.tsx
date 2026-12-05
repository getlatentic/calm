import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Row } from "@/shared/components/ui/Layout";
import { RichContentEditor } from "@/shared/components/ui/RichContentEditor";
import { Textarea } from "@/shared/components/ui/textarea";

import { removeAt, replaceAt } from "../lib/listEdit";
import {
  type CurriculumObjectiveOption,
  emptyObjectiveDraft,
  type ManualPlanDraft,
} from "../manualDraft";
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
        placeholder="Intro title"
        value={draft.intro.title}
        onChange={(event) =>
          patch({ intro: { ...draft.intro, title: event.target.value } })
        }
      />
      <RichContentEditor
        placeholder="How the lesson opens / prior knowledge activated"
        rows={2}
        value={draft.intro.content}
        onChange={(text) => patch({ intro: { ...draft.intro, content: text } })}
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
          curriculumOptions={curriculumOptions}
          entry={{ objective, index }}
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
          items={draft.misconceptions}
          label="Common misconceptions to address while teaching"
          onChange={(items) => patch({ misconceptions: items })}
        />
      </Field>
      <StringListField
        items={draft.instructionalMaterials}
        label="Instructional materials"
        onChange={(items) => patch({ instructionalMaterials: items })}
      />
      <StringListField
        items={draft.entryBehaviour}
        label="Entry behaviour"
        onChange={(items) => patch({ entryBehaviour: items })}
      />
      <StringListField
        items={draft.references}
        label="References"
        onChange={(items) => patch({ references: items })}
      />
    </ManualCard>
  );
}
