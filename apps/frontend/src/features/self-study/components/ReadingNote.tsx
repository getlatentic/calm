import { DEFAULT_TRIGGER } from "@calm/attention";

import type { StudySession } from "@/features/self-study/api/selfStudy";

import type { ReadingScreen } from "./readingScreenType";

import { type GazeActions, GazePanel } from "./GazePanel";
import { LessonSlides } from "./LessonSlides";
import { LessonStart } from "./LessonStart";
import { NotePane } from "./NotePane";
import { PanelBox } from "./SessionPageParts";

/** The lesson note: what the lesson covers before it starts, then the gaze panel above its slides. */
export function ReadingNote({ session, screen }: { screen: ReadingScreen; session: StudySession }) {
  const { reading, actions, paneRef, panelRef } = screen;
  const { helper, state, sessionData } = reading;
  const before = reading.started ? undefined : (
    <LessonStart steps={session.steps} onStart={() => reading.setChoosing(true)} />
  );
  const gazeActions: GazeActions = {
    onOpenData: actions.toggleSessionData,
    onShowCheckin: () => reading.setChatOpen(true),
    onTurnOn: () => reading.setChoosing(true),
    onPause: () => helper.pauseSupport(),
    onResume: () => helper.resumeSupport(),
    onStop: actions.stopSupport,
  };
  const gaze = { state, dwellMs: DEFAULT_TRIGGER.offContentDwellMs, unseen: sessionData.unseen };

  return (
    <NotePane
      ref={paneRef}
      before={before}
      panel={
        <PanelBox boxRef={panelRef}>
          <GazePanel actions={gazeActions} gaze={gaze} />
        </PanelBox>
      }
      session={session}
    >
      <LessonSlides
        lesson={{ slides: reading.slides, sections: session.steps.length }}
        marks={{
          lastRead: reading.lastRead,
          strategy: reading.strategy,
          onFinishStrategy: () => helper.finishStrategy(),
        }}
        slide={{ index: reading.slide, onIndexChange: reading.showSlide }}
      />
    </NotePane>
  );
}
