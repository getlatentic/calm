import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Field, FieldLabel } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";

import type { NewInvestigationForm } from "../useNewInvestigationForm";

import { Panel } from "./Panel";
import { ErrorText } from "./Text";

/** The page around the new-study form. */
export function StudyPage({ children }: { children: ReactNode }) {
  return <main className="mx-auto w-full max-w-3xl px-6 py-10">{children}</main>;
}

/** The fields of a new study and the button that creates it. */
export function StudyForm({ form }: { form: NewInvestigationForm }) {
  return (
    <form
      className="mt-6 space-y-6"
      onSubmit={(event) => {
        void form.submit(event);
      }}
    >
      <Panel className="space-y-4">
        <Field className="gap-1">
          <FieldLabel className="font-semibold text-foreground" htmlFor="study-title">
            Study name
          </FieldLabel>
          <Input
            id="study-title"
            placeholder="e.g. Grounding depth and curriculum alignment"
            {...form.register("title")}
          />
          {form.titleError && <span className="text-xs text-destructive">{form.titleError}</span>}
        </Field>

        <Field className="gap-1">
          <FieldLabel className="font-semibold text-foreground" htmlFor="study-description">
            Description <span className="font-normal text-muted-foreground">(optional)</span>
          </FieldLabel>
          <Textarea
            className="min-h-24 resize-y"
            id="study-description"
            placeholder="The hypothesis this study tests, and what it pools across."
            {...form.register("description")}
          />
        </Field>
      </Panel>

      <div className="flex items-center justify-end gap-3">
        {form.createFailed && <ErrorText>Couldn&apos;t create the study.</ErrorText>}
        <Button isLoading={form.creating} type="submit">
          Create study
        </Button>
      </div>
    </form>
  );
}
