import { useCallback, useEffect, useState, type RefObject } from "react";
import type { GazeQuality, Intent, LessonManifest, SessionState } from "@calm/attention";

import { useAttentionSession } from "@/shared/hooks/attention/useAttentionSession";
import { checkinRecords, type CheckinRecord } from "@/shared/lib/attention/checkinRecords";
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
  currentSectionId: string;
  onGoToSection: (sectionId: string) => void;
}

/**
 * The agent for one reading of a note, wired to the page: its session and state, camera setup, and
 * whether the end-of-session summary is open. Layouts (a corner dock, a chat column) draw it.
 */
export function useAttentionAgent({ manifest, learnerKey, content, currentSectionId, onGoToSection }: AttentionAgentProps) {
  const onIntent = useCallback((intent: Intent) => intent.sectionId !== null && onGoToSection(intent.sectionId), [onGoToSection]);
  const { session, state } = useAttentionSession(manifest, learnerKey, onIntent);
  const camera = useCameraSetup(session);
  const [reviewClosed, setReviewClosed] = useState(false);
  useContentContext(session, content);

  useEffect(() => session.enterSection(currentSectionId), [session, currentSectionId]);

  const [checkins, setCheckins] = useState<CheckinRecord[]>([]);
  // The event log grows in place, so the session's notifications say when to read it again.
  useEffect(
    () =>
      session.subscribe(() => {
        const next = checkinRecords(session.recorder.events);
        setCheckins((current) => (current.length === next.length ? current : next));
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
    checkins,
    /** Starts support at once on sample gaze, skipping setup: nothing is asked of the learner. */
    startSampleGaze: () => {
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
