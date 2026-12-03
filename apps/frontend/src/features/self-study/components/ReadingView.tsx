import { useMemo, useRef, useState } from "react";
import { DEFAULT_TRIGGER } from "@calm/attention";

import { Button } from "@/shared/components/ui/button";
import { AttentionModals } from "@/shared/components/attention/AttentionModals";
import { saveBlob } from "@/shared/lib/saveBlob";
import type { StudySession } from "@/features/self-study/api/selfStudy";
import { useReadingCompanion } from "@/features/self-study/hooks/useReadingCompanion";
import { useReadingEntrance } from "@/features/self-study/hooks/useReadingEntrance";
import { useReadingPlace } from "@/features/self-study/hooks/useReadingPlace";
import { useSessionDataToggle } from "@/features/self-study/hooks/useSessionDataToggle";
import { firstSlideOf, lessonSlides } from "@/features/self-study/services/lessonSlides";
import { tourStep, type TourStep } from "@/features/self-study/services/tourStep";

import { AskBox } from "./AskBox";
import { ChatDock } from "./ChatDock";
import { AgentSaid } from "./ChatLines";
import { CheckinStep } from "./checkin/CheckinStep";
import { answerRows, sectionName, START_LABEL } from "./checkin/copy";
import { ChatTimeline } from "./ChatTimeline";
import { FocusChoiceDialog } from "./FocusChoiceDialog";
import { GazePanel } from "./GazePanel";
import { LessonSlides } from "./LessonSlides";
import { LessonStart } from "./LessonStart";
import { NotePane } from "./NotePane";
import { useNoteQuestions } from "./NoteQuestions";
import { SessionDataPanel } from "./SessionDataPanel";
import { TourTip } from "./TourTip";

/**
 * Studying one lesson. It opens on what the lesson covers and focus support; Start asks how to
 * track gaze, then the lesson opens one slide at a time with the panel above it. The chat waits in the corner, and
 * check-ins arrive there. In the guided tour, two tips point out the panel and the first check-in.
 */
export function ReadingView({ session, guided }: { session: StudySession; guided: boolean }) {
  const view = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const panelBox = useRef<HTMLDivElement>(null);
  const chat = useRef<HTMLElement>(null);
  const launcher = useRef<HTMLDivElement>(null);
  const data = useRef<HTMLElement>(null);
  const neutral = useMemo(() => [chat, data], []);
  const slides = useMemo(() => lessonSlides(session.steps), [session.steps]);
  const [slide, setSlide] = useState(0);
  const section = slides[slide]?.sectionIndex ?? 0;
  const questions = useNoteQuestions(session.session_id);
  const sectionIds = useMemo(() => session.steps.map((step) => step.step_id), [session.steps]);
  const showSlide = (index: number) => {
    setSlide(index);
    pane.current?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goTo = (sectionIndex: number) => showSlide(firstSlideOf(slides, sectionIndex));
  const { agent, manifest, strategy, lastRead } = useReadingCompanion({
    sessionId: session.session_id,
    planVersionId: session.plan_version_id,
    title: session.title,
    steps: session.steps,
    pane,
    neutral,
    section,
    onGoToSection: goTo,
  });
  const { session: helper, state, checkins, openCheckin } = agent;
  const [choosing, setChoosing] = useState(false);
  const [without, setWithout] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [dismissed, setDismissed] = useState<ReadonlySet<TourStep>>(new Set());
  // Started once focus support is set up or under way, or the learner chose to study without it.
  const started = state.phase !== "idle" || without;
  useReadingEntrance(view, session.session_id, started);
  useReadingPlace(session.session_id, section, started);
  const sessionData = useSessionDataToggle(checkins.length);
  const current = session.steps[section];
  const latest = checkins.at(-1);
  const stepStart = openCheckin?.start ?? latest?.start ?? "scheduled";
  const waiting = state.phase === "active" && state.overlay !== null && state.overlay.kind !== "review";
  const tip = tourStep(state, { guided, dismissed, chatOpen });
  const dismiss = (step: TourStep) => setDismissed(new Set([...dismissed, step]));

  const footer = (
    <>
      {state.phase === "active" && state.overlay === null ? (
        <Button variant="outline" size="sm" className="justify-self-end rounded-full text-accent-deep" onClick={() => helper.selfCaught()} data-testid="self-caught">
          Help me refocus
        </Button>
      ) : null}
      <AskBox
        placeholder={current?.title ? `Ask about “${current.title}”` : "Ask about this lesson"}
        busy={questions.busy}
        onSend={(text) => current && questions.send(text, current.step_id, current.title ?? "this section", helper.recorder.events.length)}
      />
    </>
  );

  return (
    <div ref={view} className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <NotePane
        ref={pane}
        session={session}
        before={started ? undefined : <LessonStart steps={session.steps} onStart={() => setChoosing(true)} />}
        panel={
          <div ref={panelBox}>
            <GazePanel
              state={state}
              dwellMs={DEFAULT_TRIGGER.offContentDwellMs}
              unseen={sessionData.unseen}
              onOpenData={() => sessionData.show(!sessionData.open)}
              onShowCheckin={() => setChatOpen(true)}
              onTurnOn={() => setChoosing(true)}
              onPause={() => helper.pauseSupport()}
              onResume={() => helper.resumeSupport()}
              onStop={() => {
                helper.finish();
                agent.closeReview();
              }}
            />
          </div>
        }
      >
        <LessonSlides
          slides={slides}
          index={slide}
          onIndexChange={showSlide}
          sections={session.steps.length}
          lastRead={lastRead}
          strategy={strategy}
          onFinishStrategy={() => helper.finishStrategy()}
        />
      </NotePane>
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
      {started ? (
        <ChatDock open={chatOpen} onOpenChange={setChatOpen} waiting={waiting} panelRef={chat} launcherRef={launcher} footer={footer}>
          <AgentSaid>Here’s the lesson your class used. Ask me anything about it here.</AgentSaid>
          <ChatTimeline
            exchanges={questions.exchanges}
            checkins={checkins}
            manifest={manifest}
            strategy={strategy}
            reflecting={state.overlay?.kind === "reflection"}
            onSeeHow={() => sessionData.show(true)}
          />
          {state.overlay !== null ? (
            <CheckinStep
              session={helper}
              overlay={state.overlay}
              label={`${START_LABEL[stepStart]} ${checkins.length + (openCheckin === null ? 0 : 1)}`}
              rows={openCheckin === null ? [] : answerRows(openCheckin)}
              where={sectionName(sectionIds, openCheckin?.sectionId ?? null)}
              sectionIds={sectionIds}
            />
          ) : null}
        </ChatDock>
      ) : null}
      <FocusChoiceDialog
        open={choosing}
        onClose={() => setChoosing(false)}
        onCamera={() => {
          setChoosing(false);
          helper.begin();
          void agent.camera.start();
        }}
        onRecorded={() => {
          setChoosing(false);
          agent.startRecordedGaze();
        }}
        onWithout={() => {
          setChoosing(false);
          setWithout(true);
        }}
      />
      {tip === "panel" ? (
        <TourTip
          target={panelBox}
          title="Eye tracking is on"
          body="This panel will show you which part of the lesson you are seemingly looking at. While you are studying, do as you usually do."
          count="1 of 2"
          place="below"
          onDone={() => dismiss("panel")}
        />
      ) : null}
      {tip === "checkin" ? (
        <TourTip
          target={launcher}
          title="Check-in"
          body="When you have been gazing elsewhere for some time, you will receive a quick question, which you can answer as you like."
          count="2 of 2"
          place="above"
          onDone={() => dismiss("checkin")}
        />
      ) : null}
      <AttentionModals agent={agent} />
    </div>
  );
}
