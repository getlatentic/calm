import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";

import type { CreateResearchLearnerRequest } from "../types";

import { useSchoolLearnerForm } from "../hooks/useSchoolLearnerForm";

type SchoolLearnerFormProps = {
  classId: string;
  grade: string;
  isLoading: boolean;
  onSubmit: (values: CreateResearchLearnerRequest) => Promise<void>;
};

/** Renders the inline learner creation form for a selected class. */
export function SchoolLearnerForm({
  classId,
  grade,
  isLoading,
  onSubmit,
}: SchoolLearnerFormProps) {
  // React-hook-form 7 fills a registered input only when register() runs again on render.
  "use no memo";
  const { form, submit } = useSchoolLearnerForm({ classId, grade, onSubmit });

  return (
    <form
      className="grid gap-3 md:grid-cols-3"
      onSubmit={(event) => {
        void submit(event);
      }}
    >
      <Input
        placeholder="Learner code"
        {...form.register("code")}
      />
      <Input
        placeholder="Learner full name"
        {...form.register("full_name")}
      />
      <Input
        placeholder="Track"
        {...form.register("track")}
      />
      <div className="md:col-span-3">
        <Button isLoading={isLoading} type="submit">
          Add learner
        </Button>
      </div>
    </form>
  );
}
