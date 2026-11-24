import { useCallback, useEffect, useState, type RefObject } from "react";
import type { GazeQuality, Intent, LessonManifest } from "@calm/attention";

import { useAttentionSession } from "@/shared/hooks/attention/useAttentionSession";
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

  const { sensor } = state;
  const ready: { camera: boolean; quality: GazeQuality } | null =
    sensor.consent === "granted" || sensor.consent === "declined" ? { camera: sensor.kind === "camera", quality: sensor.calibration } : null;

  return {
    session,
    state,
    camera,
    ready,
    reviewing: state.overlay?.kind === "review" && !reviewClosed,
    openReview: () => setReviewClosed(false),
    closeReview: () => setReviewClosed(true),
  };
}

/** The agent as the hook returns it. */
export type AttentionAgentHandle = ReturnType<typeof useAttentionAgent>;
