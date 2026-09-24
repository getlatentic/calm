import { Link } from "@/shared/router";

import { Card } from "@/shared/components/ui/Card";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { useLessonsToPrepare } from "../hooks/useLessonsToPrepare";
import { experimentTitle } from "../lib/experiments";

/**
 * The teacher's queue of lessons to prepare. Each lesson links to its prep hub
 * (plan → revision note → assessment → per-student notes), showing the current
 * step at a glance. The research conditions run in the background and never
 * surface here. A lesson stays until every step is done.
 */
export function TeacherExperimentPlansPage() {
  const me = useAuthMe();
  const teacherId = me.data?.teacher_id ?? undefined;
  const { pending, isLoading } = useLessonsToPrepare(teacherId);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-6 py-8">
      <header className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
          Teacher
        </p>
        <h1 className="text-2xl font-semibold text-(--ink)">Lessons to prepare</h1>
        <p className="text-sm text-(--muted)">
          Each lesson goes through a few steps: author and accept its plan, review and
          accept the class revision note built from it, then accept each student&apos;s
          personalised revision note once they&apos;ve taken the assessment.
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
      ) : isLoading || me.isLoading ? (
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Loading your lessons…</p>
        </Card>
      ) : pending.length === 0 ? (
        <Card padding="lg">
          <h3 className="font-semibold text-(--ink)">You&apos;re all caught up</h3>
          <p className="mt-1 text-sm text-(--muted)">
            No lessons need preparing right now. When a new lesson is queued for you it
            lands here.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {pending.map(({ experiment, doneCount, total, current }) => (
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
          ))}
        </div>
      )}
    </main>
  );
}
