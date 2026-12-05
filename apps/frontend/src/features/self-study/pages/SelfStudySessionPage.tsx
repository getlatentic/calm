import { Button } from "@/shared/components/ui/button";
import { useParams, useSearchParams } from "@/shared/router";
import type { StudySession } from "@/features/self-study/api/selfStudy";
import { NotePane } from "@/features/self-study/components/NotePane";
import { PageMessage, PreparingLayout, RetryBox, RetryMessage } from "@/features/self-study/components/SessionPageParts";
import { ReadingView } from "@/features/self-study/components/ReadingView";
import { SelfStudyShell } from "@/features/self-study/components/SelfStudyShell";
import { WritingCard } from "@/features/self-study/components/WritingCard";
import { useStartSession, useStudySession } from "@/features/self-study/hooks/useSelfStudy";
import { resolveSessionPage } from "@/features/self-study/services/sessionPageView";
import { assertNever } from "@/shared/lib/assertNever";

function Frame({ title, sessionId, body }: { title: string; sessionId: string; body: React.ReactNode }) {
  return (
    <SelfStudyShell title={title} activeId={sessionId} sidebarOpen={false}>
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
        <Button size="sm" isLoading={retry.isPending} onClick={() => retry.mutate({ planVersionId: session.plan_version_id, guided: false })}>
          Try again
        </Button>
      </RetryBox>
    );
  return (
    <PreparingLayout>
      <NotePane session={session} before={before} />
    </PreparingLayout>
  );
}

/**
 * One self-study session: the lesson, with the chat in a corner. The sidebar starts closed so the
 * lesson has the room.
 */
export function SelfStudySessionPage() {
  const { sessionId = "" } = useParams<{ sessionId: string }>();
  const guided = useSearchParams().get("guided") === "1";
  const { data: session, isLoading, isError } = useStudySession(sessionId);
  const view = resolveSessionPage({ isLoading, isError, session });

  switch (view.kind) {
    case "loading":
      return <Frame title="Loading…" sessionId={sessionId} body={<PageMessage>Loading…</PageMessage>} />;
    case "notFound":
      return <Frame title="Not found" sessionId={sessionId} body={<PageMessage>This session isn't on this browser. Start a new topic from the sidebar.</PageMessage>} />;
    case "reading":
      return <Frame title={view.session.title} sessionId={sessionId} body={<ReadingView session={view.session} guided={guided} />} />;
    case "preparing":
      return <Frame title={view.session.title} sessionId={sessionId} body={<PreparingView session={view.session} />} />;
    default:
      return assertNever(view);
  }
}
