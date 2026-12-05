import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo } from "react";
import { useForm, type UseFormReturn, useWatch } from "react-hook-form";
import { z } from "zod";

import { useRouter, useSearchParams } from "@/shared/router";

import { useCreateExperiment, useExperimentWorkspaceLessons, useExperimentWorkspaces } from "../hooks/useExperiments";
import { useInvestigations } from "../hooks/useInvestigations";
import { lessonTopic, schoolsOf } from "./newExperimentOptions";

const formSchema = z.object({
  investigation_id: z.string().min(1, "Select a study."),
  school_id: z.string().min(1, "Select a school."),
  teacher_workspace_id: z.string().min(1, "Select a workspace."),
  lesson_period_id: z.string().min(1, "Select a lesson."),
});

export type NewExperimentValues = z.infer<typeof formSchema>;

type ExperimentForm = UseFormReturn<NewExperimentValues>;

const createErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Failed to create experiment.";

/** The choices each step offers, narrowed by the school and workspace already picked. */
function useChoices(schoolId: string, workspaceId: string) {
  const studiesQuery = useInvestigations();
  const workspacesQuery = useExperimentWorkspaces();
  const lessonsQuery = useExperimentWorkspaceLessons(workspaceId || null);
  const lessons = (lessonsQuery.data ?? []).filter((lesson) => lessonTopic(lesson) !== null);

  const studies = useMemo(
    () => (studiesQuery.data ?? []).filter((study) => study.status !== "ended"),
    [studiesQuery.data],
  );
  const workspaces = useMemo(() => workspacesQuery.data ?? [], [workspacesQuery.data]);
  const schools = useMemo(() => schoolsOf(workspaces), [workspaces]);
  const schoolWorkspaces = useMemo(
    () => (schoolId ? workspaces.filter((workspace) => workspace.school_id === schoolId) : workspaces),
    [schoolId, workspaces],
  );

  return {
    studies,
    workspaces,
    schools,
    schoolWorkspaces,
    lessons,
    // A workspace whose scheme of work has no topic-bearing lessons has nothing to study.
    workspaceHasNoLessons: Boolean(workspaceId) && !lessonsQuery.isLoading && lessons.length === 0,
  };
}

/** Fills the school and the study from the link that opened the page. */
function usePrefill(form: ExperimentForm, schoolId: string, workspaces: { school_id: string }[]) {
  const searchParams = useSearchParams();
  const prefilledSchoolId = searchParams.get("schoolId");
  const prefilledInvestigationId = searchParams.get("investigationId");

  useEffect(() => {
    if (!prefilledSchoolId || schoolId) {
      return;
    }
    if (workspaces.some((workspace) => workspace.school_id === prefilledSchoolId)) {
      form.setValue("school_id", prefilledSchoolId);
    }
  }, [form, prefilledSchoolId, schoolId, workspaces]);

  // A study's "Add experiment" launches this page with the study already chosen.
  useEffect(() => {
    if (prefilledInvestigationId) {
      form.setValue("investigation_id", prefilledInvestigationId);
    }
  }, [form, prefilledInvestigationId]);

  return prefilledInvestigationId;
}

/** The new-experiment form: its fields, the options each field offers, and the create that follows a valid submit. */
export function useNewExperimentForm() {
  const router = useRouter();
  const createMutation = useCreateExperiment();

  const form = useForm<NewExperimentValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      investigation_id: "",
      school_id: "",
      teacher_workspace_id: "",
      lesson_period_id: "",
    },
  });

  const schoolId = useWatch({ control: form.control, name: "school_id" });
  const workspaceId = useWatch({ control: form.control, name: "teacher_workspace_id" });
  const lessonPeriodId = useWatch({ control: form.control, name: "lesson_period_id" });
  const choices = useChoices(schoolId, workspaceId);
  const prefilledInvestigationId = usePrefill(form, schoolId, choices.workspaces);

  const submit = form.handleSubmit(async (values) => {
    const experiment = await createMutation.mutateAsync({
      investigation_id: values.investigation_id,
      teacher_workspace_id: values.teacher_workspace_id,
      lesson_period_id: values.lesson_period_id,
    });
    router.push(`/research/experiments/${experiment.experiment_id}`);
  });

  return {
    form,
    submit,
    studies: choices.studies,
    prefilledStudy: choices.studies.find((study) => study.investigation_id === prefilledInvestigationId) ?? null,
    studyIsPrefilled: Boolean(prefilledInvestigationId),
    schools: choices.schools,
    schoolWorkspaces: choices.schoolWorkspaces,
    lessons: choices.lessons,
    workspaceId,
    workspaceHasNoLessons: choices.workspaceHasNoLessons,
    canCreate: Boolean(lessonPeriodId),
    creating: createMutation.isPending,
    createError: createMutation.isError ? createErrorMessage(createMutation.error) : null,
  };
}

export type NewExperimentForm = ReturnType<typeof useNewExperimentForm>;
