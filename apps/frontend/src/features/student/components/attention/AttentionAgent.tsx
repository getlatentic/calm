import { useCallback, useEffect, useState, type RefObject } from "react";
import type { Intent, LessonManifest } from "@calm/attention";

import { BrainIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { saveBlob } from "@/shared/lib/saveBlob";
import { useAttentionSession } from "@/features/student/hooks/useAttentionSession";
import { useCameraSetup } from "@/features/student/hooks/useCameraSetup";
import { useContentContext } from "@/features/student/hooks/useContentContext";

import { AttentionOverlays } from "./AttentionOverlays";
import { AttentionPanel } from "./AttentionPanel";
import { AttentionSetupDialog } from "./AttentionSetupDialog";
import { GazeCalibration } from "./GazeCalibration";
import { SessionReviewDialog } from "./SessionReviewDialog";

interface Props {
  manifest: LessonManifest;
  /** Whose profile this is: what is learned is kept on this device under it. */
  learnerKey: string;
  /** The element the note is drawn in, which gaze is compared with. */
  content: RefObject<HTMLElement | null>;
  currentSectionId: string;
  onGoToSection: (sectionId: string) => void;
}

/**
 * The adaptive attention agent beside a note. It is off until the learner sets it up. While on, it
 * reads where the learner is in the note, may offer a neutral check-in or a thought check, helps
 * them back with support taken from the note, and at the end suggests what to change for them.
 */
export function AttentionAgent({ manifest, learnerKey, content, currentSectionId, onGoToSection }: Props) {
  const onIntent = useCallback((intent: Intent) => intent.sectionId !== null && onGoToSection(intent.sectionId), [onGoToSection]);
  const { session, state } = useAttentionSession(manifest, learnerKey, onIntent);
  const camera = useCameraSetup(session);
  const [reviewClosed, setReviewClosed] = useState(false);
  useContentContext(session, content);

  useEffect(() => session.enterSection(currentSectionId), [session, currentSectionId]);

  const { sensor: sensorState } = state;
  const ready = sensorState.consent === "granted" || sensorState.consent === "declined" ? { camera: sensorState.kind === "camera", quality: sensorState.calibration } : null;
  const reviewing = state.overlay?.kind === "review" && !reviewClosed;

  return (
    <>
      <AttentionPanel
        state={state}
        onSetup={() => session.begin()}
        onPause={() => session.pauseSupport()}
        onResume={() => session.resumeSupport()}
        onFinish={() => session.finish()}
        onReview={() => setReviewClosed(false)}
      />
      <AttentionSetupDialog
        open={state.phase === "setup"}
        setup={camera.setup}
        ready={ready}
        onUseCamera={() => void camera.start()}
        onCalibrate={camera.startCalibration}
        onSkipCamera={() => session.declineSensor()}
        onStart={() => session.startLesson()}
        onCancel={() => session.cancelSetup()}
      />
      {camera.setup.step === "calibrating" && camera.sensor !== null ? (
        <GazeCalibration sensor={camera.sensor} onDone={camera.finishCalibration} onCancel={camera.cancelCalibration} />
      ) : null}
      {state.phase === "active" && state.overlay === null ? (
        <Button variant="outline" size="sm" className="fixed bottom-4 left-4 z-40 rounded-full bg-surface px-3.5 shadow-md" data-testid="self-caught" onClick={() => session.selfCaught()}>
          <BrainIcon />I noticed my mind wandering
        </Button>
      ) : null}
      <AttentionOverlays session={session} overlay={state.overlay} />
      {reviewing ? (
        <SessionReviewDialog
          summary={session.summary()}
          suggestions={state.suggestions}
          onSuggestion={(id, accepted) => session.respondToSuggestion(id, accepted)}
          onDownload={() => saveBlob(new Blob([JSON.stringify(session.exportSession(false), null, 2)], { type: "application/json" }), `calm-attention-session-${session.recorder.sessionId}.json`)}
          onClose={() => setReviewClosed(true)}
        />
      ) : null}
    </>
  );
}
