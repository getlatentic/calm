"use client";

import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";

import {
  useExperimentWorkspaceLessons,
  useExperimentWorkspaces,
} from "../hooks/useExperiments";
import { useCreateInvestigation } from "../hooks/useInvestigations";
import { ExperimentWorkspaceOption } from "../lib/experiments";

const formSchema = z.object({
  teacher_workspace_id: z.string().min(1, "Select a workspace."),
  title: z.string().min(1, "Name the investigation."),
  lesson_period_ids: z.array(z.string()).min(1, "Select at least one lesson."),
});

type FormValues = z.infer<typeof formSchema>;

const fieldClass =
  "rounded-xl border border-[color:var(--line)] bg-(--surface) px-4 py-2 text-sm outline-none transition focus:border-[color:var(--accent)]";

const workspaceLabel = (option: ExperimentWorkspaceOption) =>
  [option.school_name, option.class_name, option.subject_name, option.term]
    .filter(Boolean)
    .join(" · ");

/** Create an investigation: pick a workspace + the lessons in scope. */
export default function NewInvestigationPage() {
  const router = useRouter();
  const workspacesQuery = useExperimentWorkspaces();
  const createMutation = useCreateInvestigation();

  const { register, handleSubmit, control, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { teacher_workspace_id: "", title: "", lesson_period_ids: [] },
  });
  const workspaceId = useWatch({ control, name: "teacher_workspace_id" });
  const lessonsQuery = useExperimentWorkspaceLessons(workspaceId || null);

  const submit = handleSubmit(async (values) => {
    const investigation = await createMutation.mutateAsync(values);
    router.push(`/research/investigations/${investigation.investigation_id}`);
  });

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold text-(--ink)">New investigation</h1>
      <p className="mt-1 text-sm text-(--muted)">
        Scope a class and the lessons (subtopics) this study covers.
      </p>

      <form onSubmit={submit} className="mt-6 space-y-6">
        <Card padding="lg" className="space-y-4">
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-(--ink)">Investigation name</span>
            <input className={`${fieldClass} w-full`} placeholder="e.g. JSS1 Maths T1 corpus" {...register("title")} />
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-semibold text-(--ink)">Workspace (class · subject)</span>
            <select className={`${fieldClass} w-full`} {...register("teacher_workspace_id")}>
              <option value="">Select a workspace…</option>
              {(workspacesQuery.data ?? []).map((option) => (
                <option key={option.teacher_workspace_id} value={option.teacher_workspace_id}>
                  {workspaceLabel(option)}
                </option>
              ))}
            </select>
          </label>
        </Card>

        <Card padding="lg" className="space-y-3">
          <p className="text-sm font-semibold text-(--ink)">Lessons in scope</p>
          {!workspaceId ? (
            <p className="text-sm text-(--muted)">Select a workspace to list its lessons.</p>
          ) : lessonsQuery.isLoading ? (
            <p className="text-sm text-(--muted)">Loading lessons…</p>
          ) : (lessonsQuery.data?.length ?? 0) === 0 ? (
            <p className="text-sm text-(--muted)">No lessons found for this workspace.</p>
          ) : (
            <div className="space-y-2">
              {(lessonsQuery.data ?? []).map((lesson) => (
                <label
                  key={lesson.lesson_period_id}
                  className="flex items-center gap-3 rounded-xl border border-(--line) bg-(--surface) p-3 text-sm"
                >
                  <input type="checkbox" value={lesson.lesson_period_id} {...register("lesson_period_ids")} />
                  <span className="flex-1">
                    <span className="font-medium text-(--ink)">{lesson.lesson_title}</span>
                    <span className="ml-2 text-xs text-(--muted)">
                      W{lesson.week_number} · {lesson.approved_version_count} approved
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
          {formState.errors.lesson_period_ids ? (
            <p className="text-xs text-(--danger)">{formState.errors.lesson_period_ids.message}</p>
          ) : null}
        </Card>

        <div className="flex items-center justify-end gap-3">
          {createMutation.isError ? (
            <p className="text-sm text-(--danger)">Couldn&apos;t create the investigation.</p>
          ) : null}
          <Button type="submit" isLoading={createMutation.isPending}>
            Create investigation
          </Button>
        </div>
      </form>
    </main>
  );
}
