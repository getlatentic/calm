import type { UseFormReturn } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import { CardDescription, CardTitle } from "@/shared/components/ui/card";
import { FieldError } from "@/shared/components/ui/field";

import type { LearnerFormState } from "../types";
import { FormCard, FormFooter, FormSections } from "./StudentFormParts";
import {
  ClassificationSection,
  IdentitySection,
  PersonalizationSection,
  SubjectSection,
  type SubjectModel,
} from "./StudentFormSections";

/** Whether a save is running, which learner is edited (null for a new one) and what went wrong. */
type FormStatus = { isBusy: boolean; selectedLearnerId: string | null; formError: string | null };

type StudentFormProps = {
  form: UseFormReturn<LearnerFormState>;
  onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
  status: FormStatus;
  classOptions: { value: string; label: string }[];
  subjects: SubjectModel;
};

function submitLabel({ isBusy, selectedLearnerId }: FormStatus): string {
  if (isBusy) return "Saving...";
  return selectedLearnerId ? "Save changes" : "Add learner";
}

export function StudentForm({ form, onSubmit, status, classOptions, subjects }: StudentFormProps) {
  const isNewLearner = !status.selectedLearnerId;
  const title = isNewLearner ? "Add learner" : "Edit learner";
  return (
    <FormCard
      header={
        <>
          <CardTitle>{title}</CardTitle>
          <CardDescription>
            Subjects and how the learner likes to learn.
          </CardDescription>
        </>
      }
    >
      <form onSubmit={onSubmit}>
        <FormSections>
          <IdentitySection form={form} isNewLearner={isNewLearner} />
          <ClassificationSection form={form} classOptions={classOptions} />
          <SubjectSection form={form} subjects={subjects} />
          <PersonalizationSection form={form} />
          {status.formError && <FieldError>{status.formError}</FieldError>}
        </FormSections>

        <FormFooter>
          <Button className="w-full md:w-auto" type="submit" disabled={status.isBusy}>
            {submitLabel(status)}
          </Button>
        </FormFooter>
      </form>
    </FormCard>
  );
}
