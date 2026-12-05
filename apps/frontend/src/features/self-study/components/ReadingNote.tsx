import { DEFAULT_TRIGGER } from "@calm/attention";

import type { StudySession } from "@/features/self-study/api/selfStudy";

import { GazePanel, type GazeActions } from "./GazePanel";
import { LessonSlides } from "./LessonSlides";
import { LessonStart } from "./LessonStart";
import { NotePane } from "./NotePane";
import { PanelBox } from "./SessionPageParts";
import type { ReadingScreen } from "./readingScreenType";

/** The lesson note: what the lesson covers before it starts, then the gaze panel above its slides. */
export function ReadingNote({ session, screen }: { session: StudySession; screen: ReadingScreen }) {
  const { reading, actions, paneRef, panelRef } = screen;
  const { helper, state, sessionData } = reading;
  const before = reading.started ? undefined : <LessonStart steps={session.steps} onStart={() => reading.setChoosing(true)} />;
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
      session={session}
      before={before}
      panel={
        <PanelBox boxRef={panelRef}>
          <GazePanel gaze={gaze} actions={gazeActions} />
        </PanelBox>
      }
    >
      <LessonSlides
        lesson={{ slides: reading.slides, sections: session.steps.length }}
        slide={{ index: reading.slide, onIndexChange: reading.showSlide }}
        marks={{ lastRead: reading.lastRead, strategy: reading.strategy, onFinishStrategy: () => helper.finishStrategy() }}
      />
    </NotePane>
  );
}
