import { useRef, useState } from "react";

import {
  useExperimentWorkspaceLessons,
  useExperimentWorkspaces,
} from "@/features/experiments/hooks/useExperiments";

import type { PlanSource } from "../api/reusePlan";
import { bareLessonId, readPlanFile } from "../lib/planSourceFile";

export type SourceMode = "lesson" | "file";

/** The plan file picked: its name, why it was refused, and reading it into a source. */
function useSourceFile(onChange: (source: PlanSource | null) => void) {
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement | null>(null);

  const pick = (file: File | undefined) => {
    setError(null);
    setName(file?.name ?? null);
    if (!file) {
      onChange(null);
      return;
    }
    readPlanFile(file)
      .then((sessionPlan) => onChange({ kind: "file", sessionPlan, fileName: file.name }))
      .catch(() => {
        setError("The file is not a lesson plan in JSON.");
        setName(null);
        onChange(null);
      });
  };
  const reset = () => {
    setName(null);
    setError(null);
    if (input.current) input.current.value = "";
  };
  return { name, error, input, pick, reset };
}

/** What is chosen as the plan to reuse: a lesson's approved plan, or a plan file. One at a time. */
export function usePlanSourceChoice({
  onChange,
  exceptLessonId,
}: {
  onChange: (source: PlanSource | null) => void;
  exceptLessonId?: string;
}) {
  const workspaces = useExperimentWorkspaces();
  const [mode, setMode] = useState<SourceMode>("lesson");
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [lessonId, setLessonId] = useState("");
  const lessons = useExperimentWorkspaceLessons(workspaceId);
  const { reset: resetFile, ...file } = useSourceFile(onChange);

  const withPlans = (lessons.data ?? []).filter(
    (lesson) =>
      lesson.latest_approved_version_id &&
      bareLessonId(lesson.lesson_period_id) !== bareLessonId(exceptLessonId),
  );

  const chooseMode = (next: SourceMode) => {
    if (next === mode) return;
    setMode(next);
    setLessonId("");
    resetFile();
    onChange(null);
  };

  const chooseWorkspace = (next: string | null) => {
    setWorkspaceId(next);
    setLessonId("");
    onChange(null);
  };

  const chooseLesson = (chosen: string) => {
    setLessonId(chosen);
    const version = withPlans.find((lesson) => lesson.lesson_period_id === chosen)?.latest_approved_version_id;
    onChange(version ? { kind: "version", planVersionId: version } : null);
  };

  return {
    mode,
    chooseMode,
    workspaces,
    workspaceId,
    chooseWorkspace,
    lessons: { isLoading: lessons.isLoading, withPlans },
    lessonId,
    chooseLesson,
    file,
  };
}

export type PlanSourceChoice = ReturnType<typeof usePlanSourceChoice>;
