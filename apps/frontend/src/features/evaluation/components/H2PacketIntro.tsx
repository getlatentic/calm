import type { H2Packet } from "../hooks/useRaterPacket";

import { getCompactLearnerTraits, getLearnerSummary } from "../services/raterPresentation";
import { rubricLabels } from "../services/wording";
import { H2PacketDetail } from "../types";
import { LearnerObjectiveStateTable } from "./LearnerObjectiveStateTable";
import { WorksheetButton } from "./PacketActions";
import { FocusTitle, LabelledBlock } from "./PacketIntroParts";
import { PacketIntroFrame } from "./PacketIntroShared";
import { ContextList, ContextRow, ObjectivesPanel } from "./PacketMetaPanels";

function H2IntroMiddle({ detail }: { detail: H2PacketDetail }) {
  const learnerTraits = getCompactLearnerTraits(detail.focal_learner.preferences);
  return (
    <>
      <LabelledBlock label="Learner context">
        <FocusTitle>{getLearnerSummary(detail.focal_learner)}</FocusTitle>
      </LabelledBlock>

      <ContextList>
        {learnerTraits.map((trait) => (
          <ContextRow key={trait.key} label={trait.key} value={trait.value} />
        ))}
      </ContextList>
    </>
  );
}

/** Renders the H2 packet orientation screen before the live comparison opens. */
export function H2PacketIntro({ packet }: { packet: H2Packet }) {
  const { detail } = packet;
  const copy = {
    continueLabel: "Start review",
    criteria: rubricLabels(detail.rubric),
    description:
      "Use the learner context and objectives on the right, then read the candidate versions section by section and score each candidate independently.",
    headline: "Judge how suitable each candidate version is for this learner without losing the lesson goal.",
    laneLabel: "Revision-note comparison",
  };
  const columns = {
    middle: <H2IntroMiddle detail={detail} />,
    objectives: (
      <LabelledBlock label="Lesson objectives">
        <ObjectivesPanel objectives={detail.objectives} />
      </LabelledBlock>
    ),
    extra: <LearnerObjectiveStateTable states={detail.focal_learner.objective_states} />,
  };
  const session = {
    sessionName: packet.sessionName,
    progress: packet.position,
    onContinue: packet.continueToReview,
    secondaryAction: (
      <WorksheetButton
        isLoading={packet.isDownloadingWorksheet}
        onDownload={() => {
          void packet.downloadWorksheet();
        }}
      />
    ),
  };
  return <PacketIntroFrame columns={columns} copy={copy} session={session} />;
}
