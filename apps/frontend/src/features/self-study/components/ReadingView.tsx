import type { StudySession } from "@/features/self-study/api/selfStudy";

import { AttentionModals } from "@/shared/components/attention/AttentionModals";

import { useReadingView } from "../hooks/useReadingView";
import { FocusChoiceDialog } from "./FocusChoiceDialog";
import { ReadingChat } from "./ReadingChat";
import { ReadingNote } from "./ReadingNote";
import { ReadingTourTip } from "./ReadingTourTip";
import { SessionDataPanel } from "./SessionDataPanel";
import { ReadingLayout } from "./SessionPageParts";

/**
 * Studying one lesson. It opens on what the lesson covers and focus support; Start asks how to
 * track gaze, then the lesson opens one slide at a time with the panel above it. The chat waits in the corner, and
 * check-ins arrive there. In the guided tour, two tips point out the panel and the first check-in.
 */
export function ReadingView({
  session,
  guided,
}: {
  guided: boolean;
  session: StudySession;
}) {
  const screen = useReadingView(session, guided);
  const { reading, actions, replay, viewRef, dataRef, panelRef, launcherRef } = screen;
  const { sessionData, helper, manifest } = reading;
  const dataPanel = {
    events: helper.recorder.events,
    manifest,
    replay,
    onClose: () => sessionData.show(false),
    onDownload: actions.downloadSession,
  };

  return (
    <ReadingLayout viewRef={viewRef}>
      <ReadingNote screen={screen} session={session} />
      {sessionData.open && (
        <SessionDataPanel ref={dataRef} {...dataPanel} />
      )}
      {reading.started && <ReadingChat screen={screen} />}
      <FocusChoiceDialog
        open={reading.choosing}
        onCamera={actions.chooseCamera}
        onClose={() => reading.setChoosing(false)}
        onRecorded={actions.chooseRecorded}
        onWithout={actions.chooseWithout}
      />
      <ReadingTourTip launcher={launcherRef} panel={panelRef} tip={reading.tip} onDone={reading.dismiss} />
      <AttentionModals agent={reading.agent} />
    </ReadingLayout>
  );
}
