import { Control, Controller } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";

import type { CreateSchoolWorkspaceRequest, SchoolSetupCatalog } from "../types";

import { useSchoolWorkspaceForm, type WorkspaceFormValues } from "../hooks/useSchoolWorkspaceForm";
import { workspaceChoices, type WorkspaceChoices } from "../lib/setupViews";

type SchoolWorkspaceFormProps = {
  catalog?: SchoolSetupCatalog;
  isLoading: boolean;
  onSubmit: (values: Omit<CreateSchoolWorkspaceRequest, "school_id">) => Promise<void>;
};

type FieldName = "academic_year" | "grade_level_name" | "subject_code" | "teacher_id" | "term";

type SelectField = {
  choice: keyof WorkspaceChoices;
  label: string;
  name: FieldName;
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
  choices: WorkspaceChoices;
  control: Control<WorkspaceFormValues>;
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
          options={choices[spec.choice]}
          placeholder={spec.placeholder}
          value={valueOrNull(field.value)}
          onValueChange={field.onChange}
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
  // React-hook-form 7 fills a registered input only when register() runs again on render.
  "use no memo";
  const { form, submit } = useSchoolWorkspaceForm(catalog, onSubmit);
  const choices = workspaceChoices(catalog);

  return (
    <form
      className="grid gap-3 md:grid-cols-2"
      onSubmit={(event) => {
        void submit(event);
      }}
    >
      <Input placeholder="Class name e.g. JSS1A" {...form.register("class_name")} />
      {SELECT_FIELDS.map((field) => (
        <WorkspaceSelect key={field.name} choices={choices} control={form.control} field={field} />
      ))}
      <div className="md:col-span-2">
        <Button isLoading={isLoading} type="submit">
          Add workspace
        </Button>
      </div>
    </form>
  );
}
