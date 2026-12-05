import { useAttentionModalActions } from "@/shared/hooks/attention/useAttentionModalActions";
import type { AttentionAgentHandle } from "@/shared/hooks/attention/useAttentionAgent";

import { AttentionSetupDialog } from "./AttentionSetupDialog";
import { GazeCalibration } from "./GazeCalibration";
import { SessionReviewDialog } from "./SessionReviewDialog";

/** The agent's modal steps, the same in every layout: setup, calibration, and the summary. */
export function AttentionModals({ agent }: { agent: AttentionAgentHandle }) {
  const { session, state, camera } = agent;
  const actions = useAttentionModalActions(agent);
  const useCamera = () => {
    void camera.start();
  };
  const setupActions = {
    onUseCamera: useCamera,
    onRecordedGaze: actions.useRecordedGaze,
    onCalibrate: camera.startCalibration,
    onSkipCamera: actions.skipCamera,
    onRetryCamera: actions.retryCamera,
    onStart: () => session.startLesson(),
    onCancel: actions.cancelSetup,
  };
  return (
    <>
      <AttentionSetupDialog open={actions.setupOpen} setup={camera.setup} ready={agent.ready} actions={setupActions} />
      {actions.calibrationSensor && (
        <GazeCalibration sensor={actions.calibrationSensor} onDone={camera.finishCalibration} onCancel={camera.cancelCalibration} />
      )}
      {agent.reviewing && (
        <SessionReviewDialog
          summary={session.summary()}
          suggestions={state.suggestions}
          onSuggestion={(id, accepted) => session.respondToSuggestion(id, accepted)}
          onDownload={actions.downloadSession}
          onClose={agent.closeReview}
        />
      )}
    </>
  );
}
