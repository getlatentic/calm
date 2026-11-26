import { useRef } from "react";

import { Button } from "@/shared/components/ui/button";
import { useParams, useSearchParams } from "@/shared/router";
import type { StudySession } from "@/features/self-study/api/selfStudy";
import { ChatColumn } from "@/features/self-study/components/ChatColumn";
import { AgentSaid, YouSaid } from "@/features/self-study/components/ChatLines";
import { NotePane } from "@/features/self-study/components/NotePane";
import { ReadingView } from "@/features/self-study/components/ReadingView";
import { SelfStudyShell } from "@/features/self-study/components/SelfStudyShell";
import { WritingCard } from "@/features/self-study/components/WritingCard";
import { useStartSession, useStudySession } from "@/features/self-study/hooks/useSelfStudy";
import { requestFor } from "@/features/self-study/services/request";

/**
 * One self-study session: the conversation on the left (questions and learning support), and the
 * lesson's note on the right. The sidebar starts closed so both have room.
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

/** Before there is a note to read: the wait while a lesson's note is first written, or a retry. */
function PreparingView({ session }: { session: StudySession }) {
  const pane = useRef<HTMLDivElement>(null);
  const retry = useStartSession();
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <ChatColumn footer={null}>
        <YouSaid>{requestFor(session.title)}</YouSaid>
        {session.status === "writing" ? (
          <WritingCard session={session} />
        ) : (
          <>
            <AgentSaid>I couldn't open the note just now.</AgentSaid>
            <Button size="sm" className="self-start" isLoading={retry.isPending} onClick={() => retry.mutate({ planVersionId: session.plan_version_id, guided: false })}>
              Try again
            </Button>
          </>
        )}
      </ChatColumn>
      <NotePane ref={pane} session={session} section={0} onSectionChange={() => undefined} />
    </div>
  );
}
