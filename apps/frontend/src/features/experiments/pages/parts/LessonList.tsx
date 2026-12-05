import { Link } from "@/shared/router";

import type { PreparedLesson } from "../../hooks/useLessonsToPrepare";

import { lessonHeading } from "../../lib/lessonHeading";
import { Panel } from "./Panel";

export type LessonProgress = Pick<PreparedLesson, "current" | "doneCount" | "experiment" | "total">;

function LessonLink({ lesson }: { lesson: LessonProgress }) {
  const { experiment, doneCount, total, current } = lesson;
  const heading = lessonHeading(experiment);
  const nextLabel = current ? `Next: ${current.title}` : "Ready";
  const progressLabel = ` · ${doneCount}/${total} steps done`;
  return (
    <Link className="block" href={`/app/experiment-plans/${experiment.experiment_id}`}>
      <Panel
        cardClassName="transition hover:border-primary/50"
        className="flex items-center justify-between gap-4"
      >
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-foreground">{heading.name}</h3>
          <p className="text-xs text-muted-foreground">{heading.where}</p>
          <p className="mt-1 text-xs">
            <span className="font-semibold text-primary">
              {nextLabel}
            </span>
            <span className="text-muted-foreground">{progressLabel}</span>
          </p>
        </div>
        <span aria-hidden className="shrink-0 text-lg text-muted-foreground/70">
          →
        </span>
      </Panel>
    </Link>
  );
}

/** The teacher's lessons, one card each, linking to the lesson's preparation page. */
export function LessonList({ lessons }: { lessons: LessonProgress[] }) {
  return (
    <ul className="space-y-3">
      {lessons.map((lesson) => (
        <li key={lesson.experiment.experiment_id}>
          <LessonLink lesson={lesson} />
        </li>
      ))}
    </ul>
  );
}
