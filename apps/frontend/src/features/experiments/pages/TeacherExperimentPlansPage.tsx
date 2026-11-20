import { Link } from "@/shared/router";

import { Card, CardContent } from "@/shared/components/ui/card";
import { TabBar } from "@/shared/components/ui/TabBar";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { useLessonsToPrepare } from "../hooks/useLessonsToPrepare";
import { lessonHeading } from "../lib/lessonHeading";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

const TABS = [
  { href: "/app/experiment-plans", label: "To prepare", view: "to-prepare" },
  { href: "/app/experiment-plans/all", label: "All lessons", view: "all" },
] as const;

/**
 * The teacher's lessons. **To prepare** is the queue: each lesson links to its prep hub
 * (plan → revision note → assessment → per-student notes), showing the current
 * step at a glance, and stays until every step is done. **All lessons** also lists the
 * finished ones, so a lesson can be reopened. The research conditions run in the
 * background and never surface here.
 */
export function TeacherExperimentPlansPage({ view }: { view: (typeof TABS)[number]["view"] }) {
  const me = useAuthMe();
  const teacherId = me.data?.teacher_id ?? undefined;
  const { pending, all, isLoading } = useLessonsToPrepare(teacherId);
  const shown = view === "all" ? all : pending;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-6 py-8">
      <header className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
          Teacher
        </p>
        <h1 className="text-2xl font-semibold text-foreground">
          {view === "all" ? "All lessons" : "Lessons to prepare"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Each lesson goes through a few steps: author and accept its plan, review and
          accept the class revision note built from it, then accept each student&apos;s
          personalised revision note once they&apos;ve taken the assessment.
        </p>
        <Link href="/app" className="inline-block pt-1 text-sm text-primary hover:underline">
          ← Back to workspace
        </Link>
      </header>

      <TabBar
        label="Lessons"
        tabs={TABS.map((tab) => ({ ...tab, active: tab.view === view }))}
      />

      {me.data && !teacherId ? (
        <Card><CardContent>
          <p className="text-sm text-muted-foreground">
            Sign in with a teacher code to see your lessons.
          </p>
        </CardContent></Card>
      ) : isLoading || me.isLoading ? (
        <Card><CardContent>
          <ContentSkeleton label="Loading your lessons" />
        </CardContent></Card>
      ) : shown.length === 0 ? (
        <Card><CardContent>
          <h3 className="font-semibold text-foreground">
            {view === "all" ? "No lessons yet" : "You're all caught up"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {view === "all"
              ? "When a lesson is queued for you it lands here."
              : "No lessons need preparing right now. When a new lesson is queued for you it lands here."}
          </p>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {shown.map(({ experiment, doneCount, total, current }) => (
            <Link
              key={experiment.experiment_id}
              href={`/app/experiment-plans/${experiment.experiment_id}`}
              className="block"
            >
              <Card
        className="transition hover:border-primary/50"
      ><CardContent className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  {/* A teacher sees their lesson, not the study's internal identifiers. */}
                  <h3 className="truncate font-semibold text-foreground">
                    {lessonHeading(experiment).name}
                  </h3>
                  <p className="text-xs text-muted-foreground">{lessonHeading(experiment).where}</p>
                  <p className="mt-1 text-xs">
                    <span className="font-semibold text-primary">
                      {current ? `Next: ${current.title}` : "Ready"}
                    </span>
                    <span className="text-muted-foreground"> · {doneCount}/{total} steps done</span>
                  </p>
                </div>
                <span aria-hidden className="shrink-0 text-lg text-muted-foreground/70">
                  →
                </span>
              </CardContent></Card>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
