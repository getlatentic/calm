import { Link } from "@/shared/router";

import { LessonStatus, SyllabusLesson } from "@/features/student/hooks/useStudentSyllabus";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

type LessonSyllabusListProps = {
  lessons: SyllabusLesson[];
  loading?: boolean;
};

const STATUS: Record<LessonStatus, { label: string; className: string; hint: string }> = {
  not_released: {
    label: "Not available yet",
    className: "bg-muted text-muted-foreground/70",
    hint: "Your teacher hasn't released this assessment yet — check back soon.",
  },
  open: {
    label: "Assessment open",
    className: "bg-muted text-muted-foreground",
    hint: "Take the exit assessment to unlock your personalised revision note.",
  },
  generating: {
    label: "Preparing note",
    className: "bg-warning/10 text-warning",
    hint: "Assessment submitted — your revision note is being prepared.",
  },
  awaiting_review: {
    label: "Awaiting teacher",
    className: "bg-accent text-primary",
    hint: "Your revision note is ready and waiting for your teacher to approve it.",
  },
  ready: {
    label: "Revision note ready",
    className: "bg-success/10 text-success",
    hint: "Your personalised revision note is ready.",
  },
};

/**
 * The selected subject's lessons (syllabus map). Each lesson is a link to its
 * own page (assessment → survey → revision note); the row shows the current status
 * at a glance.
 */
export default function LessonSyllabusList({ lessons, loading = false }: LessonSyllabusListProps) {
  if (loading) {
    return <ContentSkeleton label="Loading lessons" />;
  }
  if (lessons.length === 0) {
    return (
      <p className="border border-dashed border-border bg-card px-5 py-8 text-center text-sm text-muted-foreground">
        No lessons are ready in this subject yet. Check back soon.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-border border border-border bg-card">
      {lessons.map((lesson) => {
        const status = STATUS[lesson.status];
        return (
          <li key={lesson.versionId}>
            <Link
              href={`/learn/lesson/${lesson.versionId}`}
              className="flex flex-wrap items-center justify-between gap-4 p-5 transition-colors hover:bg-muted"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                    Week {lesson.week ?? "—"}
                  </span>
                  <span className={`px-2 py-0.5 text-[11px] font-medium ${status.className}`}>
                    {status.label}
                  </span>
                </div>
                <p className="mt-1 font-semibold text-foreground">{lesson.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{status.hint}</p>
              </div>
              <span aria-hidden className="shrink-0 text-lg text-muted-foreground/70">
                →
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
