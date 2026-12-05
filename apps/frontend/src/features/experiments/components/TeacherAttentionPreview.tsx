import { Link } from "@/shared/router";

import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { useLessonsToPrepare } from "../hooks/useLessonsToPrepare";
import { experimentTitle } from "../lib/experiments";

const MAX_PREVIEW = 4;

type Pending = ReturnType<typeof useLessonsToPrepare>["pending"][number];

function AttentionHeader({ count }: { count: number }) {
  return (
    <header className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-sm font-semibold text-foreground">Needs your attention</h2>
      <Link href="/app/experiment-plans" className="text-xs font-semibold text-primary hover:underline">
        See all ({count}) →
      </Link>
    </header>
  );
}

function AttentionRow({ item }: { item: Pending }) {
  const { experiment, doneCount, total, current } = item;
  const nextLabel = current ? `Next: ${current.title}` : "Ready";
  return (
    <li>
      <Link
        href={`/app/experiment-plans/${experiment.experiment_id}`}
        className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-muted"
      >
        <div className="min-w-0">
          <p className="truncate font-semibold text-foreground">{experimentTitle(experiment)}</p>
          <p className="mt-0.5 text-xs">
            <span className="font-semibold text-primary">
              {nextLabel}
            </span>
            <span className="text-muted-foreground"> · {doneCount}/{total} steps done</span>
          </p>
        </div>
        <span aria-hidden className="shrink-0 text-lg text-muted-foreground/70">
          →
        </span>
      </Link>
    </li>
  );
}

/**
 * "Needs your attention" preview for the teacher home: the lessons that need a
 * next action right now, each linking straight to its prep hub. Renders nothing
 * when there's nothing pending (the home then just shows the nav cards).
 */
export function TeacherAttentionPreview() {
  const me = useAuthMe();
  const teacherId = me.data?.teacher_id ?? undefined;
  const { pending, isLoading } = useLessonsToPrepare(teacherId);

  if (!teacherId || isLoading || pending.length === 0) return null;

  const top = pending.slice(0, MAX_PREVIEW);

  return (
    <section>
      <AttentionHeader count={pending.length} />
      <ul className="divide-y divide-border border border-border bg-card">
        {top.map((item) => (
          <AttentionRow key={item.experiment.experiment_id} item={item} />
        ))}
      </ul>
    </section>
  );
}
