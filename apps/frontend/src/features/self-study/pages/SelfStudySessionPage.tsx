import { useRef } from "react";

import { Button } from "@/shared/components/ui/button";
import { useParams } from "@/shared/router";
import type { StudySession } from "@/features/self-study/api/selfStudy";
import { AskBox } from "@/features/self-study/components/AskBox";
import { AgentSaid, YouSaid } from "@/features/self-study/components/ChatLines";
import { NotePane } from "@/features/self-study/components/NotePane";
import { NoteQuestionThread, useNoteQuestions } from "@/features/self-study/components/NoteQuestions";
import { PlacedLines, WritingCard } from "@/features/self-study/components/PlacedLines";
import { QuickCheckCard } from "@/features/self-study/components/QuickCheckCard";
import { ReadingCompanion } from "@/features/self-study/components/ReadingCompanion";
import { SelfStudyShell } from "@/features/self-study/components/SelfStudyShell";
import { useReadingPlace } from "@/features/self-study/hooks/useReadingPlace";
import { useStartSession, useStudySession, useSubmitAnswers } from "@/features/self-study/hooks/useSelfStudy";

/**
 * One self-study session: the conversation on the left (quick check, progress, questions and
 * learning support), and the note on the right as it is written and then read.
 */
export function SelfStudySessionPage() {
  const { sessionId = "" } = useParams<{ sessionId: string }>();
  const { data: session, isLoading, isError } = useStudySession(sessionId);

  if (isLoading) return <Frame title="Loading…" sessionId={sessionId} body={<p className="p-6 text-sm text-ink-2">Loading…</p>} />;
  if (isError || !session) {
    return <Frame title="Not found" sessionId={sessionId} body={<p className="p-6 text-sm text-ink-2">This session isn't on this browser. Start a new topic from the sidebar.</p>} />;
  }
  return <Frame title={session.title} sessionId={sessionId} body={<SessionBody session={session} />} />;
}

function Frame({ title, sessionId, body }: { title: string; sessionId: string; body: React.ReactNode }) {
  return (
    <SelfStudyShell title={title} activeId={sessionId}>
      {body}
    </SelfStudyShell>
  );
}

function SessionBody({ session }: { session: StudySession }) {
  const pane = useRef<HTMLDivElement>(null);
  const ready = session.status === "ready";
  const place = useReadingPlace(session.session_id, pane, session.steps.length, ready);
  const submit = useSubmitAnswers(session.session_id);
  const questions = useNoteQuestions(session.session_id);
  const current = session.steps[place.section];

  const thread = (
    <>
      <YouSaid>{session.title}</YouSaid>
      {session.questions_total !== null ? <PlacedLines session={session} /> : null}
      {ready ? <AgentSaid>Your note is ready. Ask me about any part of it.</AgentSaid> : null}
      {ready ? <NoteQuestionThread exchanges={questions.exchanges} /> : null}
    </>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <section aria-label="Conversation" className="flex flex-col gap-3.5 px-5 py-5 lg:sticky lg:top-0 lg:h-[calc(100svh-3rem)] lg:w-[24rem] lg:shrink-0 lg:overflow-y-auto">
        {ready ? (
          <ReadingCompanion
            sessionId={session.session_id}
            planVersionId={session.plan_version_id}
            title={session.title}
            steps={session.steps}
            pane={pane}
            section={place.section}
            onGoToSection={(index) => {
              place.setSection(index);
              pane.current?.querySelector(`[data-section-index="${index}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            thread={thread}
            composer={
              <AskBox
                placeholder={current?.title ? `Ask about “${current.title}”` : "Ask about this note"}
                busy={questions.busy}
                onSend={(text) => current && questions.send(text, current.step_id, current.title ?? "this section")}
              />
            }
          />
        ) : (
          <>
            {thread}
            <EarlierSteps session={session} busy={submit.isPending} onAnswers={(answers) => submit.mutate(answers)} failedSubmit={submit.isError} />
          </>
        )}
      </section>
      {session.status === "checking" ? (
        <div className="hidden flex-1 items-center justify-center border-l border-line bg-surface text-sm text-ink-2 lg:flex">Your note will open here.</div>
      ) : (
        <NotePane ref={pane} session={session} section={place.section} onSectionChange={place.setSection} />
      )}
    </div>
  );
}

function EarlierSteps({ session, busy, failedSubmit, onAnswers }: { session: StudySession; busy: boolean; failedSubmit: boolean; onAnswers: (answers: Record<string, string>) => void }) {
  const retry = useStartSession();
  if (session.status === "checking") {
    return (
      <>
        <AgentSaid>A few quick questions so your note starts at the right level. It isn't a test, and nothing is graded.</AgentSaid>
        <QuickCheckCard questions={session.questions} busy={busy} onDone={onAnswers} />
        {failedSubmit ? <p className="text-sm text-danger-ink">Your answers didn't go through. Please try again.</p> : null}
      </>
    );
  }
  if (session.status === "writing") return <WritingCard session={session} />;
  return (
    <>
      <AgentSaid>I couldn't write your note just now.</AgentSaid>
      <Button size="sm" className="self-start" isLoading={retry.isPending} onClick={() => retry.mutate(session.plan_version_id)}>
        Try again
      </Button>
    </>
  );
}
