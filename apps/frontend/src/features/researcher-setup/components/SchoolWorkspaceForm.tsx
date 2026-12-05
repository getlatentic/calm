import { Control, Controller } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";

import { useSchoolWorkspaceForm, type WorkspaceFormValues } from "../hooks/useSchoolWorkspaceForm";
import { workspaceChoices, type WorkspaceChoices } from "../lib/setupViews";
import type { CreateSchoolWorkspaceRequest, SchoolSetupCatalog } from "../types";

type SchoolWorkspaceFormProps = {
  catalog?: SchoolSetupCatalog;
  isLoading: boolean;
  onSubmit: (values: Omit<CreateSchoolWorkspaceRequest, "school_id">) => Promise<void>;
};

type FieldName = "grade_level_name" | "subject_code" | "teacher_id" | "academic_year" | "term";

type SelectField = {
  name: FieldName;
  label: string;
  choice: keyof WorkspaceChoices;
  placeholder?: string;
};

const SELECT_FIELDS: SelectField[] = [
  { name: "grade_level_name", label: "Grade", choice: "grades", placeholder: "Select grade" },
  { name: "subject_code", label: "Subject", choice: "subjects", placeholder: "Select subject" },
  { name: "teacher_id", label: "Teacher", choice: "teachers", placeholder: "Assign teacher" },
  { name: "academic_year", label: "Academic year", choice: "years" },
  { name: "term", label: "Term", choice: "terms" },
];

type WorkspaceSelectProps = {
  control: Control<WorkspaceFormValues>;
  choices: WorkspaceChoices;
  field: SelectField;
};

const valueOrNull = (value: string) => value || null;

function WorkspaceSelect({ control, choices, field: spec }: WorkspaceSelectProps) {
  return (
    <Controller
      control={control}
      name={spec.name}
      render={({ field }) => (
        <OptionSelect
          aria-label={spec.label}
          onValueChange={field.onChange}
          options={choices[spec.choice]}
          placeholder={spec.placeholder}
          value={valueOrNull(field.value)}
        />
      )}
    />
  );
}

/** Renders the inline workspace creation form for a selected school. */
export function SchoolWorkspaceForm({
  catalog,
  isLoading,
  onSubmit,
}: SchoolWorkspaceFormProps) {
  "use no memo"; // react-hook-form 7 fills a registered input only when register() runs again on render.
  const { form, submit } = useSchoolWorkspaceForm(catalog, onSubmit);
  const choices = workspaceChoices(catalog);

  return (
    <form className="grid gap-3 md:grid-cols-2" onSubmit={submit}>
      <Input placeholder="Class name e.g. JSS1A" {...form.register("class_name")} />
      {SELECT_FIELDS.map((field) => (
        <WorkspaceSelect key={field.name} control={form.control} choices={choices} field={field} />
      ))}
      <div className="md:col-span-2">
        <Button isLoading={isLoading} type="submit">
          Add workspace
        </Button>
      </div>
    </form>
  );
}
