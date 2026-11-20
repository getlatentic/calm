import { useRouter } from "@/shared/router";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Field, FieldLabel } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";

import { useCreateInvestigation } from "../hooks/useInvestigations";

const formSchema = z.object({
  title: z.string().min(1, "Name the study."),
  description: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

/** Create a study: a name + optional description. Experiments are added afterwards. */
export default function NewInvestigationPage() {
  const router = useRouter();
  const createMutation = useCreateInvestigation();

  const { register, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: "", description: "" },
  });

  const submit = handleSubmit(async (values) => {
    const investigation = await createMutation.mutateAsync({
      title: values.title,
      description: values.description?.trim() || null,
    });
    router.push(`/research/investigations/${investigation.investigation_id}`);
  });

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
        New study
      </p>
      <h1 className="mt-1 text-2xl font-semibold text-foreground">Create a study</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        A study groups experiments under a shared hypothesis — it can span several schools and
        subjects. Name it now; add experiments to it next.
      </p>

      <form onSubmit={submit} className="mt-6 space-y-6">
        <Card><CardContent className="space-y-4">
          <Field className="gap-1">
            <FieldLabel htmlFor="study-title" className="font-semibold text-foreground">
              Study name
            </FieldLabel>
            <Input
              id="study-title"
              placeholder="e.g. Grounding depth and curriculum alignment"
              {...register("title")}
            />
            {formState.errors.title ? (
              <span className="text-xs text-destructive">{formState.errors.title.message}</span>
            ) : null}
          </Field>

          <Field className="gap-1">
            <FieldLabel htmlFor="study-description" className="font-semibold text-foreground">
              Description <span className="font-normal text-muted-foreground">(optional)</span>
            </FieldLabel>
            <Textarea
              id="study-description"
              className="min-h-24 resize-y"
              placeholder="The hypothesis this study tests, and what it pools across."
              {...register("description")}
            />
          </Field>
        </CardContent></Card>

        <div className="flex items-center justify-end gap-3">
          {createMutation.isError ? (
            <p className="text-sm text-destructive">Couldn&apos;t create the study.</p>
          ) : null}
          <Button type="submit" isLoading={createMutation.isPending}>
            Create study
          </Button>
        </div>
      </form>
    </main>
  );
}
