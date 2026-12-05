import { useParams } from "react-router";

import type { StudySession } from "@/features/self-study/api/selfStudy";

import { NotePane } from "@/features/self-study/components/NotePane";
import { ReadingView } from "@/features/self-study/components/ReadingView";
import { SelfStudyShell } from "@/features/self-study/components/SelfStudyShell";
import {
  PageMessage,
  PreparingLayout,
  RetryBox,
  RetryMessage,
} from "@/features/self-study/components/SessionPageParts";
import { WritingCard } from "@/features/self-study/components/WritingCard";
import { useStartSession, useStudySession } from "@/features/self-study/hooks/useSelfStudy";
import { resolveSessionPage } from "@/features/self-study/services/sessionPageView";
import { Button } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";
import { useSearchParams } from "@/shared/router";

function Frame({ title, sessionId, body }: { body: React.ReactNode; sessionId: string; title: string }) {
  return (
    <SelfStudyShell activeId={sessionId} sidebarOpen={false} title={title}>
      {body}
    </SelfStudyShell>
  );
}

/** Before there is a lesson to study: the wait while its note is first written, or a retry. */
function PreparingView({ session }: { session: StudySession }) {
  const retry = useStartSession();
  const before =
    session.status === "writing" ? (
      <WritingCard />
    ) : (
      <RetryBox>
        <RetryMessage>The lesson couldn’t be opened just now.</RetryMessage>
        <Button
          isLoading={retry.isPending}
          size="sm"
          onClick={() => retry.mutate({ planVersionId: session.plan_version_id, guided: false })}
        >
          Try again
        </Button>
      </RetryBox>
    );
  return (
    <PreparingLayout>
      <NotePane before={before} session={session} />
    </PreparingLayout>
  );
}

/**
 * One self-study session: the lesson, with the chat in a corner. The sidebar starts closed so the
 * lesson has the room.
 */
export function SelfStudySessionPage() {
  const { sessionId = "" } = useParams();
  const guided = useSearchParams().get("guided") === "1";
  const { data: session, isLoading, isError } = useStudySession(sessionId);
  const view = resolveSessionPage({ isLoading, isError, session });

  switch (view.kind) {
    case "loading":
      return <Frame body={<PageMessage>Loading…</PageMessage>} sessionId={sessionId} title="Loading…" />;
    case "notFound":
      return (
        <Frame
          body={<PageMessage>This session isn't on this browser. Start a new topic from the sidebar.</PageMessage>}
          sessionId={sessionId}
          title="Not found"
        />
      );
    case "preparing":
      return <Frame body={<PreparingView session={view.session} />} sessionId={sessionId} title={view.session.title} />;
    case "reading":
      return (
        <Frame
          body={<ReadingView guided={guided} session={view.session} />}
          sessionId={sessionId}
          title={view.session.title}
        />
      );
    default:
      return assertNever(view);
  }
}
