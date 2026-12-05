import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { CreateSchoolWorkspaceRequest, SchoolSetupCatalog } from "../types";

const workspaceSchema = z.object({
  class_name: z.string().min(1, "Class name is required."),
  grade_level_name: z.string().min(1, "Grade level is required."),
  subject_code: z.string().min(1, "Subject is required."),
  term: z.string().min(2, "Term is required."),
  academic_year: z.string().min(4, "Academic year is required."),
  teacher_id: z.string().min(1, "Teacher is required."),
});

export type WorkspaceFormValues = z.infer<typeof workspaceSchema>;

/** The workspace creation form: defaults the year and term from the catalog and clears the class name after a save. */
export function useSchoolWorkspaceForm(
  catalog: SchoolSetupCatalog | undefined,
  onSubmit: (values: Omit<CreateSchoolWorkspaceRequest, "school_id">) => Promise<void>,
) {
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

  const submit = form.handleSubmit(async (values) => {
    await onSubmit(values);
    form.reset({ ...values, class_name: "" });
  });

  return { form, submit };
}
