import { saveBlob } from "@/shared/lib/saveBlob";

import type { useLessonReading } from "./useLessonReading";

type Reading = ReturnType<typeof useLessonReading>;

/** What the learner can do on the reading screen, each action named for what it does. */
export function useReadingActions(reading: Reading) {
  const { helper, agent, questions, current, sessionData } = reading;

  const stopSupport = () => {
    helper.finish();
    agent.closeReview();
  };

  const toggleSessionData = () => sessionData.show(!sessionData.open);

  const downloadSession = () =>
    saveBlob(
      new Blob([JSON.stringify(helper.exportSession(false), null, 2)], { type: "application/json" }),
      `calm-attention-session-${helper.recorder.sessionId}.json`,
    );

  const askAboutSection = (text: string) => {
    if (!current) {
      return;
    }
    questions.send(text, current.step_id, current.title ?? "this section", helper.recorder.events.length);
  };

  const chooseCamera = () => {
    reading.setChoosing(false);
    helper.begin();
    void agent.camera.start();
  };

  const chooseRecorded = () => {
    reading.setChoosing(false);
    agent.startRecordedGaze();
  };

  const chooseWithout = () => {
    reading.setChoosing(false);
    reading.setWithout(true);
  };

  return {
    stopSupport,
    toggleSessionData,
    downloadSession,
    askAboutSection,
    chooseCamera,
    chooseRecorded,
    chooseWithout,
  };
}
