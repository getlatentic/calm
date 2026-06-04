"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";

import {
  useCreateExperiment,
  useExperimentApprovedVersions,
  useExperimentWorkspaceLessons,
  useExperimentWorkspaces,
} from "../hooks/useExperiments";

const formSchema = z.object({
  school_id: z.string().min(1, "Select a school."),
  teacher_workspace_id: z.string().min(1, "Select a workspace."),
  lesson_period_id: z.string().min(1, "Select a lesson."),
  plan_version_id: z.string().min(1, "Select an approved version."),
});

type FormValues = z.infer<typeof formSchema>;

const fieldClass =
  "rounded-none border border-[color:var(--line)] bg-(--surface) px-4 py-2 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]";

const steps = [
  "Choose school",
  "Choose workspace",
  "Choose lesson",
  "Choose approved version",
  "Create baseline",
];

/** Renders the selector-driven experiment creation flow. */
export function NewExperimentPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const createMutation = useCreateExperiment();
  const workspacesQuery = useExperimentWorkspaces();
  const prefilledSchoolId = searchParams.get("schoolId");

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      school_id: "",
      teacher_workspace_id: "",
      lesson_period_id: "",
      plan_version_id: "",
    },
  });

  const schoolId = useWatch({ control: form.control, name: "school_id" });
  const workspaceId = useWatch({
    control: form.control,
    name: "teacher_workspace_id",
  });
  const lessonPeriodId = useWatch({
    control: form.control,
    name: "lesson_period_id",
  });

  const lessonsQuery = useExperimentWorkspaceLessons(workspaceId || null);
  const versionsQuery = useExperimentApprovedVersions(
    workspaceId || null,
    lessonPeriodId || null
  );

  const workspaces = useMemo(() => workspacesQuery.data ?? [], [workspacesQuery.data]);
  const schools = useMemo(
    () =>
      Array.from(
        new Map(
          workspaces.map((workspace) => [
            workspace.school_id,
            {
              id: workspace.school_id,
              label: `${workspace.school_name} (${workspace.school_code})`,
            },
          ])
        ).values()
      ),
    [workspaces]
  );
  const filteredWorkspaces = useMemo(
    () =>
      schoolId
        ? workspaces.filter((workspace) => workspace.school_id === schoolId)
        : workspaces,
    [schoolId, workspaces]
  );

  useEffect(() => {
    if (!prefilledSchoolId || schoolId) {
      return;
    }
    const matchingSchool = workspaces.some(
      (workspace) => workspace.school_id === prefilledSchoolId
    );
    if (matchingSchool) {
      form.setValue("school_id", prefilledSchoolId);
    }
  }, [form, prefilledSchoolId, schoolId, workspaces]);

  const submit = form.handleSubmit(async (values) => {
    const experiment = await createMutation.mutateAsync({
      teacher_workspace_id: values.teacher_workspace_id,
      plan_version_id: values.plan_version_id,
    });
    router.push(`/research/experiments/${experiment.experiment_id}`);
  });

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10">
      <header className="space-y-3">
        <div className="inline-flex rounded-none bg-[color:var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--accent-deep)]">
          New experiment
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-[color:var(--ink)]">
          Create a lesson-scoped experiment container.
        </h1>
        <p className="text-base leading-relaxed text-[color:var(--muted)]">
          Create the baseline first. Hypothesis choice happens later inside the H1 or H2 lab, not
          during experiment creation.
        </p>
      </header>

      <Card variant="glass" padding="lg" className="space-y-5">
        <div className="grid gap-3 md:grid-cols-5">
          {steps.map((step, index) => (
            <div
              key={step}
              className="rounded-3xl border border-[color:var(--line)] bg-(--surface) p-4"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Step {index + 1}
              </p>
              <p className="mt-2 text-sm font-semibold text-[color:var(--ink)]">{step}</p>
            </div>
          ))}
        </div>

        <form className="grid gap-4 md:grid-cols-2" onSubmit={submit}>
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
              Step 1 · School
            </span>
            <select
              className={fieldClass}
              {...form.register("school_id", {
                onChange: () => {
                  form.setValue("teacher_workspace_id", "");
                  form.setValue("lesson_period_id", "");
                  form.setValue("plan_version_id", "");
                },
              })}
            >
              <option value="">Select school</option>
              {schools.map((school) => (
                <option key={school.id} value={school.id}>
                  {school.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
              Step 2 · Workspace
            </span>
            <select
              className={fieldClass}
              {...form.register("teacher_workspace_id", {
                onChange: () => {
                  form.setValue("lesson_period_id", "");
                  form.setValue("plan_version_id", "");
                },
              })}
            >
              <option value="">Select workspace</option>
              {filteredWorkspaces.map((workspace) => (
                <option key={workspace.teacher_workspace_id} value={workspace.teacher_workspace_id}>
                  {workspace.workspace_name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
              Step 3 · Lesson
            </span>
            <select
              className={fieldClass}
              {...form.register("lesson_period_id", {
                onChange: () => form.setValue("plan_version_id", ""),
              })}
            >
              <option value="">Select lesson</option>
              {(lessonsQuery.data ?? []).map((lesson) => (
                <option key={lesson.lesson_period_id} value={lesson.lesson_period_id}>
                  {`Week ${lesson.week_number} · ${lesson.lesson_title}`}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
              Step 4 · Approved version
            </span>
            <select className={fieldClass} {...form.register("plan_version_id")}>
              <option value="">Select approved version</option>
              {(versionsQuery.data ?? []).map((version) => (
                <option key={version.plan_version_id} value={version.plan_version_id}>
                  {version.version_label}
                </option>
              ))}
            </select>
          </label>

          {createMutation.isError && (
            <p className="text-sm text-rose-700 md:col-span-2">
              {createMutation.error instanceof Error
                ? createMutation.error.message
                : "Failed to create experiment."}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <Button type="submit" isLoading={createMutation.isPending}>
              Create experiment
            </Button>
            <Link
              className="text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
              href="/research"
            >
              Back to research
            </Link>
          </div>
        </form>
      </Card>
    </main>
  );
}
