import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Control, Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect, type Option } from "@/shared/components/ui/option-select";

import { CreateSchoolWorkspaceRequest, SchoolSetupCatalog } from "../types";

const workspaceSchema = z.object({
  class_name: z.string().min(1, "Class name is required."),
  grade_level_name: z.string().min(1, "Grade level is required."),
  subject_code: z.string().min(1, "Subject is required."),
  term: z.string().min(2, "Term is required."),
  academic_year: z.string().min(4, "Academic year is required."),
  teacher_id: z.string().min(1, "Teacher is required."),
});

type SchoolWorkspaceFormProps = {
  catalog?: SchoolSetupCatalog;
  isLoading: boolean;
  onSubmit: (values: Omit<CreateSchoolWorkspaceRequest, "school_id">) => Promise<void>;
};

type WorkspaceFormValues = z.infer<typeof workspaceSchema>;

type WorkspaceSelectProps = {
  control: Control<WorkspaceFormValues>;
  name: "grade_level_name" | "subject_code" | "teacher_id" | "academic_year" | "term";
  label: string;
  options: Option[];
  placeholder?: string;
};

function WorkspaceSelect({ control, name, label, options, placeholder }: WorkspaceSelectProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <OptionSelect
          aria-label={label}
          onValueChange={field.onChange}
          options={options}
          placeholder={placeholder}
          value={field.value || null}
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
  const form = useForm<WorkspaceFormValues>({
    resolver: zodResolver(workspaceSchema),
    defaultValues: {
      class_name: "",
      grade_level_name: "",
      subject_code: "",
      term: "First Term",
      academic_year: "2025/2026",
      teacher_id: "",
    },
  });

  useEffect(() => {
    const defaultYear = catalog?.academic_years[0];
    const defaultTerm = catalog?.suggested_terms[0];
    if (!defaultYear || !defaultTerm) {
      return;
    }
    if (!catalog.academic_years.includes(form.getValues("academic_year"))) {
      form.setValue("academic_year", defaultYear);
    }
    if (!catalog.suggested_terms.includes(form.getValues("term"))) {
      form.setValue("term", defaultTerm);
    }
  }, [catalog, form]);

  return (
    <form
      className="grid gap-3 md:grid-cols-2"
      onSubmit={form.handleSubmit(async (values) => {
        await onSubmit(values);
        form.reset({ ...values, class_name: "" });
      })}
    >
      <Input placeholder="Class name e.g. JSS1A" {...form.register("class_name")} />
      <WorkspaceSelect
        control={form.control}
        label="Grade"
        name="grade_level_name"
        options={(catalog?.grade_levels ?? []).map((grade) => ({
          value: grade.name,
          label: grade.name,
        }))}
        placeholder="Select grade"
      />
      <WorkspaceSelect
        control={form.control}
        label="Subject"
        name="subject_code"
        options={(catalog?.subjects ?? []).map((subject) => ({
          value: subject.code,
          label: subject.name,
        }))}
        placeholder="Select subject"
      />
      <WorkspaceSelect
        control={form.control}
        label="Teacher"
        name="teacher_id"
        options={(catalog?.teachers ?? []).map((teacher) => ({
          value: teacher.id,
          label: teacher.full_name ?? teacher.email,
        }))}
        placeholder="Assign teacher"
      />
      <WorkspaceSelect
        control={form.control}
        label="Academic year"
        name="academic_year"
        options={(catalog?.academic_years ?? []).map((year) => ({ value: year, label: year }))}
      />
      <WorkspaceSelect
        control={form.control}
        label="Term"
        name="term"
        options={(catalog?.suggested_terms ?? []).map((term) => ({ value: term, label: term }))}
      />
      <div className="md:col-span-2">
        <Button isLoading={isLoading} type="submit">
          Add workspace
        </Button>
      </div>
    </form>
  );
}
