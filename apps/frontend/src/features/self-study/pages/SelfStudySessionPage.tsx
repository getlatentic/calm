import { useRef } from "react";

import { Button } from "@/shared/components/ui/button";
import { useParams, useSearchParams } from "@/shared/router";
import type { StudySession } from "@/features/self-study/api/selfStudy";
import { ChatColumn } from "@/features/self-study/components/ChatColumn";
import { AgentSaid, YouSaid } from "@/features/self-study/components/ChatLines";
import { NotePane } from "@/features/self-study/components/NotePane";
import { PlacedLines, WritingCard } from "@/features/self-study/components/PlacedLines";
import { QuickCheckCard } from "@/features/self-study/components/QuickCheckCard";
import { ReadingView } from "@/features/self-study/components/ReadingView";
import { SelfStudyShell } from "@/features/self-study/components/SelfStudyShell";
import { useStartSession, useStudySession, useSubmitAnswers } from "@/features/self-study/hooks/useSelfStudy";

/**
 * One self-study session: the conversation on the left (quick check, progress, questions and
 * learning support), and the note on the right as it is written and then read. The sidebar starts
 * closed so both have room.
 */
export function SelfStudySessionPage() {
  const { sessionId = "" } = useParams<{ sessionId: string }>();
  const guided = useSearchParams().get("guided") === "1";
  const { data: session, isLoading, isError } = useStudySession(sessionId);

  if (isLoading) return <Frame title="Loading…" sessionId={sessionId} body={<p className="p-6 text-sm text-ink-2">Loading…</p>} />;
  if (isError || !session) {
    return <Frame title="Not found" sessionId={sessionId} body={<p className="p-6 text-sm text-ink-2">This session isn't on this browser. Start a new topic from the sidebar.</p>} />;
  }
  const body = readable(session) ? <ReadingView session={session} guided={guided} /> : <PreparingView session={session} />;
  return <Frame title={session.title} sessionId={sessionId} body={body} />;
}

/** The note can be read, and the helper started, once its first section is written. */
function readable(session: StudySession): boolean {
  return session.status === "ready" || (session.status === "writing" && session.steps.length > 0);
}

function Frame({ title, sessionId, body }: { title: string; sessionId: string; body: React.ReactNode }) {
  return (
    <SelfStudyShell title={title} activeId={sessionId} sidebarOpen={false}>
      {body}
    </SelfStudyShell>
  );
}

/** Before there is anything to read: the quick check, then the wait for the first section. */
function PreparingView({ session }: { session: StudySession }) {
  const pane = useRef<HTMLDivElement>(null);
  const submit = useSubmitAnswers(session.session_id);
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <ChatColumn footer={null}>
        <YouSaid>{session.title}</YouSaid>
        {session.questions_total !== null ? <PlacedLines session={session} /> : null}
        <EarlierSteps session={session} busy={submit.isPending} onAnswers={(answers) => submit.mutate(answers)} failedSubmit={submit.isError} />
      </ChatColumn>
      {session.status === "checking" ? (
        <div className="hidden flex-1 items-center justify-center bg-surface text-sm text-ink-2 lg:flex">
          <p className="rounded-2xl border border-dashed border-line-2 px-6 py-10 text-center">Your note will appear here</p>
        </div>
      ) : (
        <NotePane ref={pane} session={session} section={0} onSectionChange={() => undefined} />
      )}
    </div>
  );
}

function EarlierSteps({ session, busy, failedSubmit, onAnswers }: { session: StudySession; busy: boolean; failedSubmit: boolean; onAnswers: (answers: Record<string, string>) => void }) {
  const retry = useStartSession();
  if (session.status === "checking") {
    return (
      <>
        <AgentSaid>
          Let’s start with {session.questions.length} quick questions so your note begins at the right level. They won’t affect your school grades.
        </AgentSaid>
        <QuickCheckCard questions={session.questions} busy={busy} onDone={onAnswers} />
        {failedSubmit ? <p className="text-sm text-danger-ink">Your answers didn't go through. Please try again.</p> : null}
      </>
    );
  }
  if (session.status === "writing") return <WritingCard session={session} />;
  return (
    <>
      <AgentSaid>I couldn't write your note just now.</AgentSaid>
      <Button size="sm" className="self-start" isLoading={retry.isPending} onClick={() => retry.mutate({ planVersionId: session.plan_version_id, guided: false })}>
        Try again
      </Button>
    </>
  );
}
