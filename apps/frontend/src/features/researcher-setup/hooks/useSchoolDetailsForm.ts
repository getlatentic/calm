import { useEffect, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { SchoolDetails } from "../types";

const schoolSchema = z.object({
  name: z.string().trim().min(1, "School name is required."),
});

type SchoolFormValues = z.infer<typeof schoolSchema>;

/** The school name form, re-filled whenever the school it edits changes. */
export function useSchoolDetailsForm(initialValues: SchoolDetails) {
  const form = useForm<SchoolFormValues>({
    resolver: zodResolver(schoolSchema),
    defaultValues: { name: initialValues.name },
  });

  // Re-sync ONLY when the initial values actually change (e.g. an edited school
  // loads). Callers pass a fresh object literal every render, so guarding on
  // identity would reset the form on every parent re-render — wiping what the
  // user just typed and making submit fail "required" on a filled form.
  const lastSignatureRef = useRef<string | null>(null);
  useEffect(() => {
    const next = { name: initialValues.name };
    const signature = JSON.stringify(next);
    if (signature !== lastSignatureRef.current) {
      lastSignatureRef.current = signature;
      form.reset(next);
    }
  }, [form, initialValues]);

  return form;
}
