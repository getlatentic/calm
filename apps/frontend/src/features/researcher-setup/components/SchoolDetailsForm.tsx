import { useEffect, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { autofillSafeSubmit } from "@/shared/lib/autofillSafeSubmit";

import type { SchoolDetails } from "../types";

const schoolSchema = z.object({
  name: z.string().trim().min(1, "School name is required."),
});

type SchoolDetailsFormProps = {
  initialValues: SchoolDetails;
  isLoading: boolean;
  submitLabel: string;
  onSubmit: (values: SchoolDetails) => Promise<void>;
};

type SchoolFormValues = z.infer<typeof schoolSchema>;

/** Create or rename a school: its name is all a person gives. */
export function SchoolDetailsForm({
  initialValues,
  isLoading,
  submitLabel,
  onSubmit,
}: SchoolDetailsFormProps) {
  "use no memo"; // react-hook-form 7 fills a registered input only when register() runs again on render.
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
