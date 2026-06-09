"use client";

import { useMemo } from "react";
import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { useAssessmentStatus } from "../hooks/useAssessmentStatus";
import { useExperiments } from "../hooks/useExperiments";
import { usePendingStudentNotes } from "../hooks/usePendingStudentNotes";
import { experimentTitle } from "../lib/experiments";
import { buildLessonPrepSteps, summariseLessonPrep } from "../services/lessonPrep";

/**
 * The teacher's queue of lessons to prepare. Each lesson shows its preparation
 * checklist (plan → review note → assessment → per-student notes), with the
 * action card for the current step beneath it. The research conditions run in
 * the background and never surface here. A lesson stays until its plan + class
 * review note are accepted AND none of its per-student notes await review.
 */
export function TeacherExperimentPlansPage() {
  const me = useAuthMe();
  const teacherId = me.data?.teacher_id ?? undefined;
  const experimentsQuery = useExperiments({ teacherId });
  const pendingNotesQuery = usePendingStudentNotes(Boolean(teacherId));

  const planVersionIds = useMemo(
    () =>
      (experimentsQuery.data ?? [])
        .map((experiment) => experiment.plan_version_id)
        .filter((id): id is string => Boolean(id)),
    [experimentsQuery.data],
  );
  const assessmentQuery = useAssessmentStatus(planVersionIds, Boolean(teacherId));
  const assessmentByPlan = useMemo(() => {
    const byPlan = new Map<string, { ready: boolean; sent: boolean }>();
    for (const row of assessmentQuery.data ?? []) {
      byPlan.set(row.plan_version_id, { ready: row.has_assessment, sent: row.released });
    }
    return byPlan;
  }, [assessmentQuery.data]);
  const assessmentFor = (planVersionId: string | null | undefined): { ready: boolean; sent: boolean } =>
    (planVersionId && assessmentByPlan.get(planVersionId)) || { ready: false, sent: false };

  // Count of per-student notes awaiting review, keyed by lesson (plan_version_id).
  const pendingNotesByPlan = useMemo(() => {
    const counts = new Map<string, number>();
    for (const note of pendingNotesQuery.data ?? []) {
      if (note.plan_version_id) {
        counts.set(note.plan_version_id, (counts.get(note.plan_version_id) ?? 0) + 1);
      }
    }
    return counts;
  }, [pendingNotesQuery.data]);

  const pendingNotesFor = (planVersionId: string | null | undefined): number =>
    planVersionId ? (pendingNotesByPlan.get(planVersionId) ?? 0) : 0;

  const pending = (experimentsQuery.data ?? []).filter((experiment) => {
    const planIncomplete = !experiment.plan_version_id || !experiment.baseline_approved_by;
    // Plan accepted but the class review note still needs the teacher's review.
    const basePackPending =
      Boolean(experiment.baseline_approved_by) && !experiment.readiness.base_pack_approved;
    // Plan accepted but the assessment hasn't been created + sent yet.
    const assessmentPending =
      Boolean(experiment.baseline_approved_by) && !assessmentFor(experiment.plan_version_id).sent;
    // Per-student notes from this lesson awaiting the teacher's approval.
    const studentNotesPending = pendingNotesFor(experiment.plan_version_id) > 0;
    return planIncomplete || basePackPending || assessmentPending || studentNotesPending;
  });

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-6 py-8">
      <header className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
          Teacher
        </p>
        <h1 className="text-2xl font-semibold text-(--ink)">Lessons to prepare</h1>
        <p className="text-sm text-(--muted)">
          Each lesson goes through a few steps: author and accept its plan, review and
          accept the class review note built from it, then accept each student&apos;s
          personalised review note once they&apos;ve taken the assessment.
        </p>
        <Link href="/research/teacher" className="inline-block pt-1 text-sm text-(--accent-deep) hover:underline">
          ← Back to workspace
        </Link>
      </header>

      {me.data && !teacherId ? (
        <Card padding="lg">
          <p className="text-sm text-(--muted)">
            Sign in with a teacher code to see your lessons.
          </p>
        </Card>
      ) : experimentsQuery.isLoading || me.isLoading ? (
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Loading your lessons…</p>
        </Card>
      ) : pending.length === 0 ? (
        <Card padding="lg">
          <h3 className="font-semibold text-(--ink)">Nothing awaiting your plan</h3>
          <p className="mt-1 text-sm text-(--muted)">
            When a new lesson is queued for you it lands here for you to author and accept.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {pending.map((experiment) => {
            const steps = buildLessonPrepSteps(
              experiment,
              pendingNotesFor(experiment.plan_version_id),
              assessmentFor(experiment.plan_version_id),
            );
            const { doneCount, total, current } = summariseLessonPrep(steps);
            return (
              <Link
                key={experiment.experiment_id}
                href={`/research/teacher/experiment-plans/${experiment.experiment_id}`}
                className="block"
              >
                <Card
                  padding="lg"
                  className="flex items-center justify-between gap-4 transition hover:border-(--accent)/50"
                >
                  <div className="min-w-0">
                    {/* A teacher sees their lesson, not the study's internal identifiers. */}
                    <h3 className="truncate font-semibold text-(--ink)">
                      {experimentTitle(experiment)}
                    </h3>
                    <p className="text-xs text-(--muted)">
                      {[experiment.subject_name, experiment.grade_level]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p className="mt-1 text-xs">
                      <span className="font-semibold text-(--accent-deep)">
                        {current ? `Next: ${current.title}` : "Ready"}
                      </span>
                      <span className="text-(--muted)"> · {doneCount}/{total} steps done</span>
                    </p>
                  </div>
                  <span aria-hidden className="shrink-0 text-lg text-(--faint)">
                    →
                  </span>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
