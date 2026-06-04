"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";

const schema = z.object({
  display_name: z.string().min(2, "Enter your name."),
});

type FormValues = z.infer<typeof schema>;

type RaterIdentityFormProps = {
  isLoading: boolean;
  onSubmit: (displayName: string) => Promise<void>;
};

/** Captures the named rater identity used to persist scoring progress. */
export function RaterIdentityForm({
  isLoading,
  onSubmit,
}: RaterIdentityFormProps) {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { display_name: "" },
  });

  const submit = form.handleSubmit(
    async (values) => {
      setSubmitError(null);
      try {
        await onSubmit(values.display_name);
      } catch {
        setSubmitError("Unable to start the rater session. Try again.");
      }
    },
    () => undefined
  );

  return (
    <Card variant="glass" padding="lg" className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          Rater identity
        </p>
        <h2 className="mt-1 text-lg font-semibold text-[color:var(--ink)]">
          Start with your name
        </h2>
      </div>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          void submit(event).catch(() => undefined);
        }}
      >
        <input
          className="w-full rounded-none border border-[color:var(--line)] bg-(--surface) px-4 py-2 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
          placeholder="Full name"
          {...form.register("display_name")}
        />
        {form.formState.errors.display_name && (
          <p className="text-sm text-(--danger-ink)">{form.formState.errors.display_name.message}</p>
        )}
        {submitError ? <p className="text-sm text-(--danger-ink)">{submitError}</p> : null}
        <Button isLoading={isLoading} type="submit">
          Continue as rater
        </Button>
      </form>
    </Card>
  );
}
