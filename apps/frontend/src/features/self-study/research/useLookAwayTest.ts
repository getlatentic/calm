import { type RefObject, useEffect, useMemo, useState } from "react";

import { useAttentionAgent } from "@/shared/hooks/attention/useAttentionAgent";
import { noteToManifest } from "@/shared/lib/attention/noteLesson";
import { saveBlob } from "@/shared/lib/saveBlob";

import { lookAwayView } from "./lookAwayRun";
import { LOOK_AWAY_SCRIPT, scoreRecording } from "./lookAwayScript";
import { PASSAGE } from "./passage";
import { recordingFile } from "./recordingFile";
import { useLookAwayRecording } from "./useLookAwayRecording";

const MANIFEST = noteToManifest({
  artefact_id: "look-away-test",
  plan_version_id: "look-away-test",
  subtopic: PASSAGE.title,
  steps: [PASSAGE.step],
});

/**
 * The look-away test as the page needs it: the adult tick, starting the camera, the run and its
 * view, the score, and the download. The camera goes off as soon as the last cue has been read.
 */
export function useLookAwayTest(passage: RefObject<HTMLElement | null>) {
  const agent = useAttentionAgent({
    manifest: MANIFEST,
    learnerKey: "look-away-test",
    content: passage,
    currentSectionId: PASSAGE.step.step_id,
    onGoToSection: () => undefined,
  });
  const { session, state, closeReview } = agent;
  const [adult, setAdult] = useState(false);
  const [nudged, setNudged] = useState(false);
  const running = state.phase === "active" && state.sensor.kind === "camera";
  const run = useLookAwayRecording(session, LOOK_AWAY_SCRIPT, running);
  const score = useMemo(() => scoreRecording(LOOK_AWAY_SCRIPT, run.rows), [run.rows]);

  useEffect(() => {
    if (run.done) {
      session.finish();
      closeReview();
    }
  }, [run.done, session, closeReview]);

  return {
    agent,
    view: lookAwayView(state, run),
    adult,
    setAdult,
    missingTick: nudged && !adult,
    score,
    begin: () => {
      if (!adult) {
        setNudged(true);
        return;
      }
      session.begin();
      agent.camera.start().catch(() => undefined);
    },
    download: () => {
      const { file, name } = recordingFile({
        browser: navigator.userAgent,
        events: session.recorder.events,
        rows: run.rows,
        savedAt: new Date(),
        score,
        screen: { width: window.innerWidth, height: window.innerHeight },
        script: LOOK_AWAY_SCRIPT,
      });
      saveBlob(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }), name);
    },
  };
}
