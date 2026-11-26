import { useMemo, useRef, useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { AttentionModals } from "@/shared/components/attention/AttentionModals";
import { saveBlob } from "@/shared/lib/saveBlob";
import type { StudySession } from "@/features/self-study/api/selfStudy";
import { useReadingCompanion } from "@/features/self-study/hooks/useReadingCompanion";
import { useNoteInView } from "@/features/self-study/hooks/useNoteInView";
import { useReadingEntrance } from "@/features/self-study/hooks/useReadingEntrance";
import { useReadingPlace } from "@/features/self-study/hooks/useReadingPlace";
import { requestFor } from "@/features/self-study/services/request";
import { Appear } from "@/shared/lib/motion/Appear";
import { useSessionDataToggle } from "@/features/self-study/hooks/useSessionDataToggle";

import { AskBox } from "./AskBox";
import { ChatColumn } from "./ChatColumn";
import { AgentSaid, YouSaid } from "./ChatLines";
import { CheckinStep } from "./checkin/CheckinStep";
import { answerRows, sectionName, START_LABEL } from "./checkin/copy";
import { ChatTimeline } from "./ChatTimeline";
import { GazePanel } from "./GazePanel";
import { HelperOffer } from "./HelperOffer";
import { NotePane } from "./NotePane";
import { useNoteQuestions } from "./NoteQuestions";
import { SessionDataPanel } from "./SessionDataPanel";

/**
 * Reading the lesson's note: the conversation on the left, with the helper's check-ins in it; the
 * note on the right, with where gaze is and the support chosen marked in it; and, on request, the
 * session data beside them. The guided demo leads with recorded gaze and offers the camera too.
 */
export function ReadingView({ session, guided }: { session: StudySession; guided: boolean }) {
  const view = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const openStep = useRef<HTMLDivElement>(null);
  const chat = useRef<HTMLElement>(null);
  const data = useRef<HTMLElement>(null);
  const neutral = useMemo(() => [chat, data], []);
  const place = useReadingPlace(session.session_id, pane, session.steps.length, true);
  const questions = useNoteQuestions(session.session_id);
  const sectionIds = useMemo(() => session.steps.map((step) => step.step_id), [session.steps]);
  const goTo = (index: number) => {
    place.setSection(index);
    pane.current?.querySelector(`[data-section-index="${index}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const { agent, manifest, strategy, lastRead } = useReadingCompanion({
    sessionId: session.session_id,
    planVersionId: session.plan_version_id,
    title: session.title,
    steps: session.steps,
    pane,
    neutral,
    section: place.section,
    onGoToSection: goTo,
  });
  const { session: helper, state, checkins, openCheckin } = agent;
  const [declined, setDeclined] = useState(false);
  const entered = useReadingEntrance(view, session.session_id);
  const note = useNoteInView(pane);
  // The helper is offered only once the note has arrived and been on screen, so it never starts
  // watching a note the learner has not seen.
  const offering = state.phase === "idle" && !declined && entered && note.seen;
  const sessionData = useSessionDataToggle(checkins.length);
  const current = session.steps[place.section];
  const latest = checkins.at(-1);
  const stepStart = openCheckin?.start ?? latest?.start ?? "scheduled";

  // The open check-in sits in the chat on a wide screen, and docks at the bottom of a narrow one,
  // where the chat is above the note and out of sight while reading.
  const step =
    state.overlay === null ? null : (
      <CheckinStep
        session={helper}
        overlay={state.overlay}
        label={`${START_LABEL[stepStart]} ${checkins.length + (openCheckin === null ? 0 : 1)}`}
        rows={openCheckin === null ? [] : answerRows(openCheckin)}
        where={sectionName(sectionIds, openCheckin?.sectionId ?? null)}
        sectionIds={sectionIds}
      />
    );

  const footer = (
    <>
      {state.phase === "active" && state.overlay === null ? (
        <Button variant="outline" size="sm" className="justify-self-end rounded-full text-accent-deep" onClick={() => helper.selfCaught()} data-testid="self-caught">
          Help me refocus
        </Button>
      ) : null}
      <AskBox
        placeholder={current?.title ? `Ask about “${current.title}”` : "Ask about this note"}
        busy={questions.busy}
        onSend={(text) => current && questions.send(text, current.step_id, current.title ?? "this section", helper.recorder.events.length)}
      />
    </>
  );

  return (
    <div ref={view} className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <ChatColumn ref={chat} footer={footer}>
        <div data-enter="request">
          <YouSaid>{requestFor(session.title)}</YouSaid>
        </div>
        <div data-enter="reply">
          <AgentSaid>Here’s the note your class used for this lesson. Ask me anything about it here.</AgentSaid>
        </div>
        {offering ? (
          <Appear>
            <HelperOffer
              guided={guided}
              onRecordedGaze={() => note.whenInView(agent.startRecordedGaze)}
              onCamera={() => helper.begin()}
              onDecline={() => setDeclined(true)}
            />
          </Appear>
        ) : null}
        <ChatTimeline
          exchanges={questions.exchanges}
          checkins={checkins}
          manifest={manifest}
          strategy={strategy}
          reflecting={state.overlay?.kind === "reflection"}
          onSeeHow={() => sessionData.show(true)}
        />
        {step !== null ? (
          <div ref={openStep} className="hidden lg:grid">
            {step}
          </div>
        ) : null}
      </ChatColumn>
      {step !== null ? <div className="fixed inset-x-3 bottom-3 z-30 max-h-[70svh] overflow-y-auto rounded-2xl shadow-xl lg:hidden">{step}</div> : null}
      <NotePane
        ref={pane}
        session={session}
        section={place.section}
        onSectionChange={place.setSection}
        lastRead={lastRead}
        strategy={strategy}
        onFinishStrategy={() => helper.finishStrategy()}
        panel={
          <GazePanel
            state={state}
            unseen={sessionData.unseen}
            onOpenData={() => sessionData.show(!sessionData.open)}
            onShowCheckin={() => openStep.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })}
            onTurnOn={() => setDeclined(false)}
            onPause={() => helper.pauseSupport()}
            onResume={() => helper.resumeSupport()}
            onStop={() => {
              helper.finish();
              agent.closeReview();
            }}
          />
        }
      />
      {sessionData.open ? (
        <SessionDataPanel
          ref={data}
          events={helper.recorder.events}
          manifest={manifest}
          replay={state.sensor.kind === "replay"}
          onClose={() => sessionData.show(false)}
          onDownload={() =>
            saveBlob(new Blob([JSON.stringify(helper.exportSession(false), null, 2)], { type: "application/json" }), `calm-attention-session-${helper.recorder.sessionId}.json`)
          }
        />
      ) : null}
      <AttentionModals agent={agent} />
    </div>
  );
}
