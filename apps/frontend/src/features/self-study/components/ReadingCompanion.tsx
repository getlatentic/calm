import { useMemo, useState, type ReactNode, type RefObject } from "react";
import type { ReviewNoteSection } from "@calm/react";

import { AttentionModals } from "@/shared/components/attention/AttentionModals";
import { AttentionOverlays } from "@/shared/components/attention/AttentionOverlays";
import { AttentionPanel } from "@/shared/components/attention/AttentionPanel";
import { CheckinTrail } from "@/shared/components/attention/CheckinTrail";
import { GazeReadout } from "@/shared/components/attention/GazeReadout";
import { SupportIntro } from "@/shared/components/attention/SupportIntro";
import { SelfReportButton } from "@/shared/components/attention/SelfReportButton";
import { useAttentionAgent } from "@/shared/hooks/attention/useAttentionAgent";
import { noteToManifest } from "@/shared/lib/attention/noteLesson";

/** All guests on one browser share what the agent learns, since a guest has no account. */
const GUEST_LEARNER = "guest";

interface Props {
  sessionId: string;
  planVersionId: string;
  title: string;
  steps: ReviewNoteSection[];
  pane: RefObject<HTMLElement | null>;
  section: number;
  onGoToSection: (index: number) => void;
  /** The conversation so far: the result, and questions about the note. */
  thread: ReactNode;
  composer: ReactNode;
}

/**
 * Learning support in the chat column: introduced in full when the note opens, then a status bar at
 * the top, with its check-ins and help back in the conversation, so nothing floats over the note.
 */
export function ReadingCompanion({
  sessionId,
  planVersionId,
  title,
  steps,
  pane,
  section,
  onGoToSection,
  thread,
  composer,
}: Props) {
  const manifest = useMemo(
    () =>
      noteToManifest({
        artefact_id: sessionId,
        plan_version_id: planVersionId,
        subtopic: title,
        steps,
      }),
    [sessionId, planVersionId, title, steps],
  );
  const agent = useAttentionAgent({
    manifest,
    learnerKey: GUEST_LEARNER,
    content: pane,
    currentSectionId: steps[section]?.step_id ?? steps[0]?.step_id ?? "",
    onGoToSection: (stepId) => {
      const index = steps.findIndex((step) => step.step_id === stepId);
      if (index >= 0) onGoToSection(index);
    },
  });
  const { session, state } = agent;
  const [introClosed, setIntroClosed] = useState(false);
  return (
    <>
      {state.phase === "idle" && !introClosed ? (
        <SupportIntro
          onSampleGaze={agent.startSampleGaze}
          onCamera={() => session.begin()}
          onDismiss={() => setIntroClosed(true)}
        />
      ) : (
        <AttentionPanel
          state={state}
          onSetup={() => session.begin()}
          onPause={() => session.pauseSupport()}
          onResume={() => session.resumeSupport()}
          onFinish={() => session.finish()}
          onReview={agent.openReview}
        />
      )}
      {state.phase === "active" ? <GazeReadout gaze={state.gaze} /> : null}
      {thread}
      <CheckinTrail records={agent.checkins} />
      <AttentionOverlays
        session={session}
        overlay={state.overlay}
        placement="inline"
      />
      <AttentionModals agent={agent} />
      <div className="mt-auto grid gap-3">
        {state.phase === "active" && state.overlay === null ? (
          <SelfReportButton
            floating={false}
            onReport={() => session.selfCaught()}
          />
        ) : null}
        {composer}
      </div>
    </>
  );
}
