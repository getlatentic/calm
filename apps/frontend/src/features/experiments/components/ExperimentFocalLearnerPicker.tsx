import type { FormEventHandler, ReactNode } from "react";

import { useEffect, useId } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Checkbox } from "@/shared/components/ui/checkbox";

import { ExperimentFocalLearnerOption } from "../lib/experiments";
import { type CandidateView, candidateView, toggleLearnerId } from "../lib/focalLearnerPicker";
import { Stack } from "./ExperimentLayout";
import { Eyebrow, Note, SmallNote } from "./ExperimentText";

type ExperimentFocalLearnerPickerProps = {
  candidates: ExperimentFocalLearnerOption[];
  isSaving: boolean;
  onSave: (learnerIds: string[]) => Promise<void>;
  selectedLearnerIds: string[];
};

type FormValues = {
  learnerIds: string[];
};

function PickerHeader({ savedCount }: { savedCount: number }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <Eyebrow>Focal learners</Eyebrow>
        <h3 className="mt-1 text-lg font-semibold text-foreground">
          Save the learner shortlist for H2
        </h3>
      </div>
      <span className="text-sm text-muted-foreground">{savedCount} saved</span>
    </header>
  );
}

function CandidateGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 md:grid-cols-2">{children}</div>;
}

function CandidateOption({
  candidate,
  view,
  onToggle,
}: {
  candidate: ExperimentFocalLearnerOption;
  onToggle: () => void;
  view: CandidateView;
}) {
  const checkboxId = useId();
  return (
    <label className={view.className} htmlFor={checkboxId}>
      <div className="flex items-start gap-3">
        <Checkbox
          checked={view.checked}
          className="mt-1"
          disabled={view.disabled}
          id={checkboxId}
          onCheckedChange={onToggle}
        />
        <Stack gap={1}>
          <p className="font-semibold text-foreground">{candidate.learner_name}</p>
          <SmallNote>{candidate.learner_id}</SmallNote>
          <SmallNote>{view.evidenceLabel}</SmallNote>
        </Stack>
      </div>
    </label>
  );
}

type SaveControl = {
  isSaving: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  saveDisabled: boolean;
};

type CandidateFormProps = {
  candidates: ExperimentFocalLearnerOption[];
  onToggle: (learnerId: string) => void;
  save: SaveControl;
  selected: string[];
};

function CandidateForm({ candidates, selected, onToggle, save }: CandidateFormProps) {
  return (
    <form className="space-y-4" onSubmit={save.onSubmit}>
      <CandidateGrid>
        {candidates.map((candidate) => (
          <CandidateOption
            key={candidate.learner_id}
            candidate={candidate}
            view={candidateView(candidate, selected)}
            onToggle={() => onToggle(candidate.learner_id)}
          />
        ))}
      </CandidateGrid>
      <Button disabled={save.saveDisabled} isLoading={save.isSaving} type="submit">
        Save focal learners
      </Button>
    </form>
  );
}

function PickerBody({
  candidates,
  selected,
  isSaving,
  onToggle,
  onSubmit,
}: Omit<CandidateFormProps, "save"> & Omit<SaveControl, "saveDisabled">) {
  const saveDisabled = selected.length === 0;
  if (candidates.length === 0) {
    return <Note>No learners are available in this workspace yet.</Note>;
  }
  return (
    <CandidateForm
      candidates={candidates}
      save={{ saveDisabled, isSaving, onSubmit }}
      selected={selected}
      onToggle={onToggle}
    />
  );
}

/** Persists the selected focal learners used to unlock H2 generation. */
export function ExperimentFocalLearnerPicker({
  candidates,
  selectedLearnerIds,
  onSave,
  isSaving,
}: ExperimentFocalLearnerPickerProps) {
  const form = useForm<FormValues>({
    defaultValues: { learnerIds: selectedLearnerIds },
  });

  useEffect(() => {
    form.reset({ learnerIds: selectedLearnerIds });
  }, [form, selectedLearnerIds]);

  const currentValues = useWatch({
    control: form.control,
    name: "learnerIds",
  });

  const toggleLearner = (learnerId: string) => {
    form.setValue("learnerIds", toggleLearnerId(currentValues, learnerId), { shouldDirty: true });
  };

  const submit = form.handleSubmit(async (values) => {
    await onSave(values.learnerIds);
  });

  return (
    <Card>
      <CardContent className="space-y-4">
        <PickerHeader savedCount={selectedLearnerIds.length} />
        <PickerBody
          candidates={candidates}
          isSaving={isSaving}
          selected={currentValues}
          onSubmit={(event) => {
            void submit(event);
          }}
          onToggle={toggleLearner}
        />
      </CardContent>
    </Card>
  );
}
