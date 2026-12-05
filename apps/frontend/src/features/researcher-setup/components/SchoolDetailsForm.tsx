import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { autofillSafeSubmit } from "@/shared/lib/autofillSafeSubmit";

import { useSchoolDetailsForm } from "../hooks/useSchoolDetailsForm";
import type { SchoolDetails } from "../types";

type SchoolDetailsFormProps = {
  initialValues: SchoolDetails;
  isLoading: boolean;
  submitLabel: string;
  onSubmit: (values: SchoolDetails) => Promise<void>;
};

/** Create or rename a school: its name is all a person gives. */
export function SchoolDetailsForm({
  initialValues,
  isLoading,
  submitLabel,
  onSubmit,
}: SchoolDetailsFormProps) {
  "use no memo"; // react-hook-form 7 fills a registered input only when register() runs again on render.
  const form = useSchoolDetailsForm(initialValues);
  const { errors } = form.formState;

  return (
    <form
      className="space-y-5"
      onSubmit={autofillSafeSubmit(form, ["name"], onSubmit)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="school-name">
          School name
        </Label>
        <Input
          id="school-name"
          placeholder="e.g. Greenfield Secondary School"
          {...form.register("name")}
        />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      <Button isLoading={isLoading} type="submit">
        {submitLabel}
      </Button>
    </form>
  );
}
