"use client";

import { useEffect, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/shared/components/ui/Button";

import { researcherSetupFieldClass } from "../constants";
import { SchoolSetupCatalog, UpdateSchoolRequest, suggestSchoolCode } from "../types";

const schoolSchema = z.object({
  name: z.string().min(1, "School name is required."),
  school_code: z.string().min(2, "School code is required."),
  default_academic_year: z.string().min(4, "Academic year is required."),
  current_term: z.string().min(2, "Current term is required."),
});

type SchoolDetailsFormProps = {
  catalog?: SchoolSetupCatalog;
  initialValues: UpdateSchoolRequest;
  isLoading: boolean;
  submitLabel: string;
  onSubmit: (values: UpdateSchoolRequest) => Promise<void>;
};

type SchoolFormValues = z.infer<typeof schoolSchema>;

/** Renders the reusable school create/update form for researcher setup pages. */
export function SchoolDetailsForm({
  catalog,
  initialValues,
  isLoading,
  submitLabel,
  onSubmit,
}: SchoolDetailsFormProps) {
  const form = useForm<SchoolFormValues>({
    resolver: zodResolver(schoolSchema),
    defaultValues: initialValues,
  });

  // Re-sync ONLY when the initial values actually change (e.g. an edited school
  // loads). Callers pass a fresh object literal every render, so guarding on
  // identity would reset the form on every parent re-render — wiping what the user
  // just typed and making submit fail "required" on a filled form.
  const lastSignatureRef = useRef<string | null>(null);
  useEffect(() => {
    const signature = JSON.stringify(initialValues);
    if (signature !== lastSignatureRef.current) {
      lastSignatureRef.current = signature;
      form.reset(initialValues);
    }
  }, [form, initialValues]);

  useEffect(() => {
    const defaultYear = catalog?.academic_years[0];
    const defaultTerm = catalog?.suggested_terms[0];
    if (!defaultYear || !defaultTerm) {
      return;
    }

    if (!catalog.academic_years.includes(form.getValues("default_academic_year"))) {
      form.setValue("default_academic_year", defaultYear);
    }
    if (!catalog.suggested_terms.includes(form.getValues("current_term"))) {
      form.setValue("current_term", defaultTerm);
    }
  }, [catalog, form]);

  const { errors } = form.formState;

  return (
    <form className="space-y-3" onSubmit={form.handleSubmit(onSubmit)}>
      <div className="space-y-1">
        <input
          className={researcherSetupFieldClass}
          placeholder="School name"
          {...form.register("name")}
        />
        {errors.name && <p className="text-xs text-(--danger-ink)">{errors.name.message}</p>}
      </div>
      <div className="space-y-1">
        <div className="flex gap-2">
          <input
            className={`${researcherSetupFieldClass} flex-1`}
            placeholder="School code"
            {...form.register("school_code")}
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => form.setValue("school_code", suggestSchoolCode(form.getValues("name")))}
          >
            Suggest
          </Button>
        </div>
        {errors.school_code && (
          <p className="text-xs text-(--danger-ink)">{errors.school_code.message}</p>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <select
          className={researcherSetupFieldClass}
          {...form.register("default_academic_year")}
        >
          {(catalog?.academic_years ?? []).map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
        <select className={researcherSetupFieldClass} {...form.register("current_term")}>
          {(catalog?.suggested_terms ?? []).map((term) => (
            <option key={term} value={term}>
              {term}
            </option>
          ))}
        </select>
      </div>
      <Button isLoading={isLoading} type="submit">
        {submitLabel}
      </Button>
    </form>
  );
}
