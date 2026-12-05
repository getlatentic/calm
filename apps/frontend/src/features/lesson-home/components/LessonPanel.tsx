import { LessonChatEntry } from "@/features/lesson-chat/components/LessonChatEntry";
import { buttonVariants } from "@/shared/components/ui/button";
import { MutedText } from "@/shared/components/ui/Text";
import { type NeedsItem, RightPanel } from "@/shared/components/workspace/RightPanel";
import { Link } from "@/shared/router";

import type { HomeRow } from "../lib/lessonHome";

import { CreationsInProgress } from "./CreationsInProgress";
import { LessonConversations } from "./LessonConversations";

const needsItem = (row: HomeRow): NeedsItem => ({
  id: row.key,
  title: row.title,
  detail: row.detail,
  actions: row.action ? (
    <Link
      className={buttonVariants({ variant: "secondary", size: "sm" })}
      href={row.action.href}
    >
      {row.action.label}
    </Link>
  ) : undefined,
});

function AgentColumn({
  lessonPeriodId,
  planVersionId,
}: {
  lessonPeriodId: string;
  planVersionId: null | string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <CreationsInProgress planVersionId={planVersionId} />
      <LessonChatEntry lessonId={lessonPeriodId} />
      <LessonConversations lessonPeriodId={lessonPeriodId} />
      <MutedText className="text-muted-foreground/70" size="xs">
        Chat about the whole lesson, or open a material to talk to its own
        chat.
      </MutedText>
    </div>
  );
}

/** Beside a lesson: what waits for the teacher, and the agent's chats about the lesson. */
export function LessonPanel({
  lessonPeriodId,
  planVersionId,
  waiting,
}: {
  lessonPeriodId: string;
  planVersionId: null | string;
  waiting: HomeRow[];
}) {
  return (
    <RightPanel
      agent={
        <AgentColumn
          lessonPeriodId={lessonPeriodId}
          planVersionId={planVersionId}
        />
      }
      needs={waiting.map(needsItem)}
    />
  );
}
