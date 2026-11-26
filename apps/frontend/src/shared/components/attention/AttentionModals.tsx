import { SAMPLE_CALIBRATION, sampleGazeSensor } from "@/shared/lib/attention/sampleGaze";
import { saveBlob } from "@/shared/lib/saveBlob";
import type { AttentionAgentHandle } from "@/shared/hooks/attention/useAttentionAgent";

import { AttentionSetupDialog } from "./AttentionSetupDialog";
import { GazeCalibration } from "./GazeCalibration";
import { SessionReviewDialog } from "./SessionReviewDialog";

/** The agent's modal steps, the same in every layout: setup, calibration, and the summary. */
export function AttentionModals({ agent }: { agent: AttentionAgentHandle }) {
  const { session, state, camera } = agent;
  return (
    <>
      <AttentionSetupDialog
        open={state.phase === "setup"}
        setup={camera.setup}
        ready={agent.ready}
        onUseCamera={() => void camera.start()}
        onRecordedGaze={() => session.useSensor(sampleGazeSensor(() => agent.content.current), SAMPLE_CALIBRATION, false)}
        onCalibrate={camera.startCalibration}
        onSkipCamera={() => {
          camera.reset();
          session.declineSensor();
        }}
        onRetryCamera={() => {
          camera.reset();
          void camera.start();
        }}
        onStart={() => session.startLesson()}
        onCancel={() => {
          camera.reset();
          session.cancelSetup();
        }}
      />
      {camera.setup.step === "calibrating" && camera.sensor !== null ? (
        <GazeCalibration sensor={camera.sensor} onDone={camera.finishCalibration} onCancel={camera.cancelCalibration} />
      ) : null}
      {agent.reviewing ? (
        <SessionReviewDialog
          summary={session.summary()}
          suggestions={state.suggestions}
          onSuggestion={(id, accepted) => session.respondToSuggestion(id, accepted)}
          onDownload={() =>
            saveBlob(
              new Blob([JSON.stringify(session.exportSession(false), null, 2)], { type: "application/json" }),
              `calm-attention-session-${session.recorder.sessionId}.json`,
            )
          }
          onClose={agent.closeReview}
        />
      ) : null}
    </>
  );
}
