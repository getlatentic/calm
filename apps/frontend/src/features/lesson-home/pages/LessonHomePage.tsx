import { Link } from "@/shared/router";
import { buttonVariants } from "@/shared/components/ui/button";
import {
  RightPanel,
  type NeedsItem,
} from "@/shared/components/workspace/RightPanel";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

import { HomeRowView } from "../components/HomeRowView";
import { StartOver } from "../components/StartOver";
import { CreationsInProgress } from "../components/CreationsInProgress";
import { LessonChatEntry } from "@/features/lesson-chat/components/LessonChatEntry";
import { LessonConversations } from "../components/LessonConversations";
import { useLessonHome } from "../hooks/useLessonHome";
import { waitingOn, type HomeRow } from "../lib/lessonHome";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

const OVERLINE =
  "text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70";

function Section({
  title,
  rows,
  planVersionId,
}: {
  title: string;
  rows: HomeRow[];
  planVersionId: string | null;
}) {
  if (rows.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className={OVERLINE}>{title}</h2>
      <ul className="border border-border bg-card">
        {rows.map((row) => (
          <HomeRowView key={row.key} row={row} planVersionId={planVersionId} />
        ))}
      </ul>
    </section>
  );
}

const needsItem = (row: HomeRow): NeedsItem => ({
  id: row.key,
  title: row.title,
  detail: row.detail,
  actions: row.action ? (
    <Link
      href={row.action.href}
      className={buttonVariants({ variant: "secondary", size: "sm" })}
    >
      {row.action.label}
    </Link>
  ) : undefined,
});

/** A lesson: its plan, the materials made from it, and the learners' evidence and notes. */
export function LessonHomePage({ lessonPeriodId }: { lessonPeriodId: string }) {
  const home = useLessonHome(lessonPeriodId);
  const waiting = waitingOn([
    home.rows.plan,
    ...home.rows.materials,
    ...home.rows.learners,
  ]);

  const panel = (
    <RightPanel
      needs={waiting.map(needsItem)}
      agent={
        <div className="flex flex-col gap-4">
          <CreationsInProgress planVersionId={home.planVersionId} />
          <LessonChatEntry lessonId={lessonPeriodId} />
          <LessonConversations lessonPeriodId={lessonPeriodId} />
          <p className="text-xs text-muted-foreground/70">
            Chat about the whole lesson, or open a material to talk to its own
            chat.
          </p>
        </div>
      }
    />
  );

  return (
    <WorkspacePage panel={panel}>
      <div className="flex flex-col gap-5">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-foreground">
            {home.lesson?.title ?? "Lesson"}
          </h1>
          {home.lesson ? <p className="text-xs text-muted-foreground">Week {home.lesson.week}</p> : null}
        </header>

        {home.isError ? (
          <p className="text-sm text-destructive">
            Couldn&apos;t load this lesson.
          </p>
        ) : null}
        {home.isLoading ? (
          <ContentSkeleton label="Loading lesson" />
        ) : null}
        {!home.isLoading ? (
          <>
            <Section
              title="Plan"
              rows={[home.rows.plan]}
              planVersionId={home.planVersionId}
            />
            <Section
              title="Class materials"
              rows={home.rows.materials}
              planVersionId={home.planVersionId}
            />
            <Section
              title="For each learner"
              rows={home.rows.learners}
              planVersionId={home.planVersionId}
            />
            <StartOver lessonPeriodId={lessonPeriodId} />
          </>
        ) : null}
      </div>
    </WorkspacePage>
  );
}
