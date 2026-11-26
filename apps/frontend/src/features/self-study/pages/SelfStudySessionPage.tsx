import { Button } from "@/shared/components/ui/button";
import { useParams, useSearchParams } from "@/shared/router";
import type { StudySession } from "@/features/self-study/api/selfStudy";
import { NotePane } from "@/features/self-study/components/NotePane";
import { ReadingView } from "@/features/self-study/components/ReadingView";
import { SelfStudyShell } from "@/features/self-study/components/SelfStudyShell";
import { WritingCard } from "@/features/self-study/components/WritingCard";
import { useStartSession, useStudySession } from "@/features/self-study/hooks/useSelfStudy";

/**
 * One self-study session: the lesson, with the chat in a corner. The sidebar starts closed so the
 * lesson has the room.
 */
export function SelfStudySessionPage() {
  const { sessionId = "" } = useParams<{ sessionId: string }>();
  const guided = useSearchParams().get("guided") === "1";
  const { data: session, isLoading, isError } = useStudySession(sessionId);

  if (isLoading) return <Frame title="Loading…" sessionId={sessionId} body={<p className="p-6 text-sm text-ink-2">Loading…</p>} />;
  if (isError || !session) {
    return <Frame title="Not found" sessionId={sessionId} body={<p className="p-6 text-sm text-ink-2">This session isn't on this browser. Start a new topic from the sidebar.</p>} />;
  }
  const body = session.status === "ready" ? <ReadingView session={session} guided={guided} /> : <PreparingView session={session} />;
  return <Frame title={session.title} sessionId={sessionId} body={body} />;
}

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
      <div className="grid justify-items-start gap-3">
        <p className="text-sm text-ink">The lesson couldn’t be opened just now.</p>
        <Button size="sm" isLoading={retry.isPending} onClick={() => retry.mutate({ planVersionId: session.plan_version_id, guided: false })}>
          Try again
        </Button>
      </div>
    );
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <NotePane session={session} before={before} />
    </div>
  );
}
