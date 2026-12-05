import type { GazeQuality, Intent, LessonManifest, Session, SessionState } from "@calm/attention";

import { type RefObject, useCallback, useEffect, useState } from "react";

import { useAttentionSession } from "@/shared/hooks/attention/useAttentionSession";
import { useCameraSetup } from "@/shared/hooks/attention/useCameraSetup";
import { useContentContext } from "@/shared/hooks/attention/useContentContext";
import { type CheckinRecord, type OpenCheckin, readCheckins } from "@/shared/lib/attention/checkinRecords";
import { SAMPLE_CALIBRATION, sampleGazeSensor } from "@/shared/lib/attention/sampleGaze";

/** Where the agent is attached: the note it reads, whose profile it learns, and where the learner is. */
export type AttentionAgentProps = {
  /** The element the note is drawn in, which gaze is compared with. */
  content: RefObject<HTMLElement | null>;
  currentSectionId: string;
  /** Whose profile this is: what is learned is kept on this device under it. */
  learnerKey: string;
  manifest: LessonManifest;
  /** Elements the learner is meant to look at too, such as a chat beside the note: gaze there is not away. */
  neutral?: readonly RefObject<HTMLElement | null>[];
  onGoToSection: (sectionId: string) => void;
};

type CheckinLog = { done: CheckinRecord[]; open: null | OpenCheckin; size: number };

/** The check-ins read from the session's event log, read again whenever the log grows. */
function useCheckinLog(session: Session): CheckinLog {
  const [log, setLog] = useState<CheckinLog>({ size: 0, done: [], open: null });
  // The event log grows in place, so the session's notifications say when to read it again.
  useEffect(
    () =>
      session.subscribe(() => {
        const size = session.recorder.events.length;
        setLog((current) => (current.size === size ? current : { size, ...readCheckins(session.recorder.events) }));
      }),
    [session],
  );
  return log;
}

/** The sensor and its quality once the learner has chosen camera or no camera; null while still choosing. */
function readyOf({ sensor }: SessionState): null | { quality: GazeQuality; sensor: SessionState["sensor"]["kind"] } {
  return sensor.consent === "granted" || sensor.consent === "declined"
    ? { sensor: sensor.kind, quality: sensor.calibration }
    : null;
}

/**
 * The agent for one reading of a note, wired to the page: its session and state, camera setup, and
 * whether the end-of-session summary is open. Layouts (a corner dock, a chat column) draw it.
 */
export function useAttentionAgent({
  manifest,
  learnerKey,
  content,
  neutral,
  currentSectionId,
  onGoToSection,
}: AttentionAgentProps) {
  const onIntent = useCallback(
    (intent: Intent) => intent.sectionId !== null && onGoToSection(intent.sectionId),
    [onGoToSection],
  );
  const { session, state } = useAttentionSession(manifest, learnerKey, onIntent);
  const camera = useCameraSetup(session);
  const [reviewClosed, setReviewClosed] = useState(false);
  useContentContext(session, content, neutral);

  useEffect(() => session.enterSection(currentSectionId), [session, currentSectionId]);

  const log = useCheckinLog(session);

  return {
    session,
    state,
    camera,
    ready: readyOf(state),
    content,
    checkins: log.done,
    openCheckin: log.open,
    /** Grows whenever the event log does, for views drawn from it. */
    logSize: log.size,
    /** Starts support at once on recorded gaze, skipping setup: nothing is asked of the learner. */
    startRecordedGaze: () => {
      session.begin();
      session.useSensor(
        sampleGazeSensor(() => content.current),
        SAMPLE_CALIBRATION,
        false,
      );
      session.startLesson();
    },
    reviewing: state.overlay?.kind === "review" && !reviewClosed,
    openReview: () => setReviewClosed(false),
    closeReview: () => setReviewClosed(true),
  };
}

/** The agent as the hook returns it. */
export type AttentionAgentHandle = ReturnType<typeof useAttentionAgent>;
