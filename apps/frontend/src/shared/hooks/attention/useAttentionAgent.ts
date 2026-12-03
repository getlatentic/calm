import { useCallback, useEffect, useState, type RefObject } from "react";
import type { GazeQuality, Intent, LessonManifest, SessionState } from "@calm/attention";

import { useAttentionSession } from "@/shared/hooks/attention/useAttentionSession";
import { readCheckins, type CheckinRecord, type OpenCheckin } from "@/shared/lib/attention/checkinRecords";
import { SAMPLE_CALIBRATION, sampleGazeSensor } from "@/shared/lib/attention/sampleGaze";
import { useCameraSetup } from "@/shared/hooks/attention/useCameraSetup";
import { useContentContext } from "@/shared/hooks/attention/useContentContext";

/** Where the agent is attached: the note it reads, whose profile it learns, and where the learner is. */
export interface AttentionAgentProps {
  manifest: LessonManifest;
  /** Whose profile this is: what is learned is kept on this device under it. */
  learnerKey: string;
  /** The element the note is drawn in, which gaze is compared with. */
  content: RefObject<HTMLElement | null>;
  /** Elements the learner is meant to look at too, such as a chat beside the note: gaze there is not away. */
  neutral?: readonly RefObject<HTMLElement | null>[];
  currentSectionId: string;
  onGoToSection: (sectionId: string) => void;
}

/**
 * The agent for one reading of a note, wired to the page: its session and state, camera setup, and
 * whether the end-of-session summary is open. Layouts (a corner dock, a chat column) draw it.
 */
export function useAttentionAgent({ manifest, learnerKey, content, neutral, currentSectionId, onGoToSection }: AttentionAgentProps) {
  const onIntent = useCallback((intent: Intent) => intent.sectionId !== null && onGoToSection(intent.sectionId), [onGoToSection]);
  const { session, state } = useAttentionSession(manifest, learnerKey, onIntent);
  const camera = useCameraSetup(session);
  const [reviewClosed, setReviewClosed] = useState(false);
  useContentContext(session, content, neutral);

  useEffect(() => session.enterSection(currentSectionId), [session, currentSectionId]);

  const [log, setLog] = useState<{ size: number; done: CheckinRecord[]; open: OpenCheckin | null }>({ size: 0, done: [], open: null });
  // The event log grows in place, so the session's notifications say when to read it again.
  useEffect(
    () =>
      session.subscribe(() => {
        const size = session.recorder.events.length;
        setLog((current) => (current.size === size ? current : { size, ...readCheckins(session.recorder.events) }));
      }),
    [session],
  );

  const { sensor } = state;
  const ready: { sensor: SessionState["sensor"]["kind"]; quality: GazeQuality } | null =
    sensor.consent === "granted" || sensor.consent === "declined" ? { sensor: sensor.kind, quality: sensor.calibration } : null;

  return {
    session,
    state,
    camera,
    ready,
    content,
    checkins: log.done,
    openCheckin: log.open,
    /** Grows whenever the event log does, for views drawn from it. */
    logSize: log.size,
    /** Starts support at once on recorded gaze, skipping setup: nothing is asked of the learner. */
    startRecordedGaze: () => {
      session.begin();
      session.useSensor(sampleGazeSensor(() => content.current), SAMPLE_CALIBRATION, false);
      session.startLesson();
    },
    reviewing: state.overlay?.kind === "review" && !reviewClosed,
    openReview: () => setReviewClosed(false),
    closeReview: () => setReviewClosed(true),
  };
}

/** The agent as the hook returns it. */
export type AttentionAgentHandle = ReturnType<typeof useAttentionAgent>;
