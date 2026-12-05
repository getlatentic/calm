import type { AttentionAgentHandle } from "@/shared/hooks/attention/useAttentionAgent";

import { useAttentionModalActions } from "@/shared/hooks/attention/useAttentionModalActions";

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
    onCalibrate: () => camera.startCalibration(),
    onSkipCamera: actions.skipCamera,
    onRetryCamera: actions.retryCamera,
    onStart: () => session.startLesson(),
    onCancel: actions.cancelSetup,
  };
  return (
    <>
      <AttentionSetupDialog actions={setupActions} open={actions.setupOpen} ready={agent.ready} setup={camera.setup} />
      {actions.calibrationSensor && (
        <GazeCalibration
          sensor={actions.calibrationSensor}
          onCancel={() => camera.cancelCalibration()}
          onDone={(result) => camera.finishCalibration(result)}
        />
      )}
      {agent.reviewing && (
        <SessionReviewDialog
          suggestions={state.suggestions}
          summary={session.summary()}
          onClose={agent.closeReview}
          onDownload={actions.downloadSession}
          onSuggestion={(id, accepted) => session.respondToSuggestion(id, accepted)}
        />
      )}
    </>
  );
}
