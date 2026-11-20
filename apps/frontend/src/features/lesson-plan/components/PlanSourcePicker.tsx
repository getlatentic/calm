import { useRef, useState } from "react";

import {
  useExperimentWorkspaceLessons,
  useExperimentWorkspaces,
} from "@/features/experiments/hooks/useExperiments";

import { Button } from "@/shared/components/ui/button";
import { OptionSelect } from "@/shared/components/ui/option-select";

import type { PlanSource } from "../api/reusePlan";

/** Read a plan file as a plan's content; anything that is not a JSON object is refused. */
async function readPlanFile(file: File): Promise<Record<string, unknown>> {
  const parsed: unknown = JSON.parse(await file.text());
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("The file does not hold a lesson plan.");
  }
  return parsed as Record<string, unknown>;
}

/** Stands for "nothing chosen" in a select, whose values cannot be empty. */
const NONE = "none";

/** A lesson id as a page's address spells it, without hyphens, so the two spellings compare equal. */
const bare = (id: string | undefined): string => (id ?? "").replaceAll("-", "");

type Mode = "lesson" | "file";

const MODES: { mode: Mode; label: string; hint: string }[] = [
  {
    mode: "lesson",
    label: "Another lesson's plan",
    hint: "An approved plan from a lesson of any class",
  },
  {
    mode: "file",
    label: "A plan file",
    hint: "A lesson plan saved as a JSON file",
  },
];

/** Choose the plan to reuse: the approved plan of another lesson, or a plan file. One at a time. */
export function PlanSourcePicker({
  onChange,
  allowFile = true,
  exceptLessonId,
}: {
  onChange: (source: PlanSource | null) => void;
  /** The lesson the plan is for, which is not offered as its own source. */
  exceptLessonId?: string;
  /** Whether a plan file can be chosen too; a lesson note is copied from a saved plan only. */
  allowFile?: boolean;
}) {
  const workspaces = useExperimentWorkspaces();
  const [mode, setMode] = useState<Mode>("lesson");
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [lessonId, setLessonId] = useState("");
  const lessons = useExperimentWorkspaceLessons(workspaceId);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  const withPlans = (lessons.data ?? []).filter(
    (lesson) =>
      lesson.latest_approved_version_id &&
      bare(lesson.lesson_period_id) !== bare(exceptLessonId),
  );

  const choose = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    setLessonId("");
    setFileName(null);
    setFileError(null);
    if (fileInput.current) fileInput.current.value = "";
    onChange(null);
  };

  const pickFile = (file: File | undefined) => {
    setFileError(null);
    setFileName(file?.name ?? null);
    if (!file) return onChange(null);
    readPlanFile(file)
      .then((sessionPlan) =>
        onChange({ kind: "file", sessionPlan, fileName: file.name }),
      )
      .catch(() => {
        setFileError("The file is not a lesson plan in JSON.");
        setFileName(null);
        onChange(null);
      });
  };

  return (
    <div className="space-y-4">
      {allowFile ? (
        <div
          role="group"
          aria-label="Where the plan comes from"
          className="grid gap-2 sm:grid-cols-2"
        >
          {MODES.map(({ mode: option, label, hint }) => (
            <Button
              key={option}
              variant="ghost"
              aria-pressed={mode === option}
              onClick={() => choose(option)}
              className={`h-auto flex-col items-start justify-start gap-0.5 rounded-none whitespace-normal border px-3 py-2 text-left font-normal hover:bg-transparent ${
                mode === option
                  ? "border-foreground bg-card"
                  : "border-input text-muted-foreground hover:border-muted-foreground"
              }`}
            >
              <span className="text-sm font-semibold text-foreground">
                {label}
              </span>
              <span className="text-xs text-muted-foreground">{hint}</span>
            </Button>
          ))}
        </div>
      ) : null}

      {mode === "lesson" ? (
        <fieldset className="space-y-2">
          <legend className="sr-only">Another lesson&apos;s plan</legend>
          {workspaces.isError ? (
            <p className="text-sm text-destructive">
              Couldn&apos;t load the lessons that have plans.
              {allowFile ? " Use a plan file instead." : ""}
            </p>
          ) : (
            <div className="flex flex-wrap gap-3">
              <OptionSelect
                aria-label="Class"
                className="w-auto"
                value={workspaceId ?? NONE}
                onValueChange={(value) => {
                  setWorkspaceId(value === NONE ? null : value);
                  setLessonId("");
                  onChange(null);
                }}
                options={[
                  { value: NONE, label: "Choose a class" },
                  ...(workspaces.data ?? []).map((workspace) => ({
                    value: workspace.teacher_workspace_id,
                    label: `${workspace.class_name} · ${workspace.subject_name} · ${workspace.term} ${workspace.academic_year}`,
                  })),
                ]}
              />
              <OptionSelect
                aria-label="Lesson"
                className="w-auto"
                disabled={workspaceId === null}
                value={lessonId || NONE}
                onValueChange={(value) => {
                  const chosen = value === NONE ? "" : value;
                  setLessonId(chosen);
                  const version = withPlans.find(
                    (lesson) => lesson.lesson_period_id === chosen,
                  )?.latest_approved_version_id;
                  onChange(
                    version
                      ? { kind: "version", planVersionId: version }
                      : null,
                  );
                }}
                options={[
                  {
                    value: NONE,
                    label:
                      workspaceId && !lessons.isLoading && withPlans.length === 0
                        ? "No lesson here has an approved plan"
                        : "Choose a lesson",
                  },
                  ...withPlans.map((lesson) => ({
                    value: lesson.lesson_period_id,
                    label: `Week ${lesson.week_number}, period ${lesson.period_number}: ${lesson.lesson_title}`,
                  })),
                ]}
              />
            </div>
          )}
        </fieldset>
      ) : (
        <fieldset className="space-y-2">
          <legend className="sr-only">A plan file</legend>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            aria-label="Plan file"
            className="sr-only"
            onChange={(event) => pickFile(event.target.files?.[0])}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileInput.current?.click()}
            >
              {fileName ? "Choose another file" : "Choose a file"}
            </Button>
            <span className="text-sm text-muted-foreground">
              {fileName ?? "No file chosen"}
            </span>
          </div>
          {fileError ? (
            <p className="text-sm text-destructive">{fileError}</p>
          ) : null}
        </fieldset>
      )}
    </div>
  );
}
