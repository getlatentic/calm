"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { ExperimentPlanGate } from "../components/ExperimentPlanGate";
import { useExperiments } from "../hooks/useExperiments";
import { experimentTitle } from "../lib/experiments";

/**
 * The teacher's queue of experiments awaiting their plan. For each experiment the
 * researcher has set up against one of the teacher's lessons, the teacher authors
 * the experiment's own plan and freezes it (the same two actions as production) —
 * freezing triggers C0–C3. Experiments whose plan is already frozen drop off.
 */
export function TeacherExperimentPlansPage() {
  const me = useAuthMe();
  const teacherId = me.data?.teacher_id ?? undefined;
  const experimentsQuery = useExperiments({ teacherId });

  const pending = (experimentsQuery.data ?? []).filter(
    (experiment) => !experiment.plan_version_id || !experiment.baseline_approved_by
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-6 py-8">
      <header className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
          Research
        </p>
        <h1 className="text-2xl font-semibold text-(--ink)">Experiment plans</h1>
        <p className="text-sm text-(--muted)">
          For each experiment a researcher set up on your lessons, author its own plan, then freeze
          it — the same two steps you do in production. Freezing triggers the study.
        </p>
        <Link href="/research/teacher" className="inline-block pt-1 text-sm text-(--accent-deep) hover:underline">
          ← Back to workspace
        </Link>
      </header>

      {me.data && !teacherId ? (
        <Card padding="lg">
          <p className="text-sm text-(--muted)">
            Sign in with a teacher code to see experiments assigned to your lessons.
          </p>
        </Card>
      ) : experimentsQuery.isLoading || me.isLoading ? (
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Loading your experiments…</p>
        </Card>
      ) : pending.length === 0 ? (
        <Card padding="lg">
          <h3 className="font-semibold text-(--ink)">Nothing awaiting your plan</h3>
          <p className="mt-1 text-sm text-(--muted)">
            When a researcher sets up an experiment on one of your lessons, it lands here for you to
            author + freeze its plan.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {pending.map((experiment) => (
            <section key={experiment.experiment_id} className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <h3 className="font-semibold text-(--ink)">{experimentTitle(experiment)}</h3>
                <span className="font-mono text-xs text-(--muted)">
                  {experiment.experiment_code}
                </span>
              </div>
              <p className="text-xs text-(--muted)">
                {/* Use the grade value as the class (one class per grade for now). */}
                {[experiment.subject_name, experiment.grade_level].filter(Boolean).join(" · ")}
              </p>
              <ExperimentPlanGate
                experimentId={experiment.experiment_id}
                planVersionId={experiment.plan_version_id}
                baselineApprovedBy={experiment.baseline_approved_by}
                navigateToReviewOnAuthor
              />
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
