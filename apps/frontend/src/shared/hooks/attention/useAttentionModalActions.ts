import { SAMPLE_CALIBRATION, sampleGazeSensor } from "@/shared/lib/attention/sampleGaze";
import { saveBlob } from "@/shared/lib/saveBlob";

import type { AttentionAgentHandle } from "./useAttentionAgent";

/** What the agent's modal steps show, and what each of their buttons does. */
export function useAttentionModalActions(agent: AttentionAgentHandle) {
  const { session, state, camera } = agent;
  return {
    setupOpen: state.phase === "setup",
    calibrationSensor: camera.setup.step === "calibrating" ? camera.sensor : null,
    useRecordedGaze: () =>
      session.useSensor(
        sampleGazeSensor(() => agent.content.current),
        SAMPLE_CALIBRATION,
        false,
      ),
    skipCamera: () => {
      camera.reset();
      session.declineSensor();
    },
    retryCamera: () => {
      camera.reset();
      void camera.start();
    },
    cancelSetup: () => {
      camera.reset();
      session.cancelSetup();
    },
    downloadSession: () =>
      saveBlob(
        new Blob([JSON.stringify(session.exportSession(false), null, 2)], { type: "application/json" }),
        `calm-attention-session-${session.recorder.sessionId}.json`,
      ),
  };
}
