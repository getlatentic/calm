"use client";

import Link from "next/link";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { InvestigationLesson } from "../lib/experiments";

const STATUS: Record<string, { label: string; variant: "warning" | "accent" | "success" | "outline" }> = {
  needs_plan: { label: "Needs plan", variant: "warning" },
  plan_ready: { label: "Plan ready", variant: "accent" },
  experiment_ready: { label: "Experiment", variant: "success" },
  missing: { label: "Unavailable", variant: "outline" },
};

type InvestigationLessonsTableProps = {
  lessons: InvestigationLesson[];
  disabled: boolean;
  creatingLessonId: string | null;
  onCreateExperiment: (lesson: InvestigationLesson) => void;
};

/** The investigation's scope lessons + their plan/experiment state and next action. */
export function InvestigationLessonsTable({
  lessons,
  disabled,
  creatingLessonId,
  onCreateExperiment,
}: InvestigationLessonsTableProps) {
  if (lessons.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-(--line) bg-white/60 p-6 text-center text-sm text-(--muted)">
        No lessons in scope yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-y-2 text-left text-sm">
        <thead className="text-(--muted)">
          <tr>
            <th className="px-3">Lesson</th>
            <th className="px-3">Week/Period</th>
            <th className="px-3">State</th>
            <th className="px-3">Action</th>
          </tr>
        </thead>
        <tbody>
          {lessons.map((lesson) => {
            const status = STATUS[lesson.status] ?? STATUS.missing;
            return (
              <tr
                key={lesson.lesson_period_id}
                className="rounded-2xl bg-white/90 shadow-[0_10px_24px_rgba(18,16,22,0.06)]"
              >
                <td className="px-3 py-3">
                  <div className="font-semibold text-(--ink)">{lesson.lesson_title}</div>
                  {lesson.lesson_subtitle ? (
                    <div className="text-xs text-(--muted)">{lesson.lesson_subtitle}</div>
                  ) : null}
                </td>
                <td className="px-3 py-3 text-xs text-(--muted)">
                  W{lesson.week_number ?? "?"} · P{lesson.period_number ?? "?"}
                </td>
                <td className="px-3 py-3">
                  <Badge variant={status.variant}>{status.label}</Badge>
                </td>
                <td className="px-3 py-3">
                  {lesson.status === "experiment_ready" && lesson.experiment_id ? (
                    <Link
                      className="rounded-full border border-(--line) px-3 py-1.5 text-xs font-semibold text-(--ink) transition hover:border-(--accent)"
                      href={`/research/experiments/${lesson.experiment_id}`}
                    >
                      Open experiment
                    </Link>
                  ) : lesson.status === "plan_ready" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={disabled}
                      isLoading={creatingLessonId === lesson.lesson_period_id}
                      onClick={() => onCreateExperiment(lesson)}
                    >
                      Create experiment
                    </Button>
                  ) : (
                    <span className="text-xs text-(--muted)">Author a plan first</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
