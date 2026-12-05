import type { H1Packet } from "../hooks/useRaterPacket";

import { h1IntroView } from "../services/h1PacketView";
import { rubricLabels } from "../services/wording";
import { H1PacketDetail } from "../types";
import { WorksheetButton } from "./PacketActions";
import { FocusMeta, FocusTitle, LabelledBlock, ObjectivesHeading } from "./PacketIntroParts";
import { PacketIntroFrame } from "./PacketIntroShared";
import { ContextList, ContextRow, ObjectivesPanel } from "./PacketMetaPanels";

function H1IntroMiddle({ detail }: { detail: H1PacketDetail }) {
  const sheet = detail.reference_sheet;
  const view = h1IntroView(detail);
  return (
    <>
      <LabelledBlock label="Current lesson">
        <FocusTitle>{view.lessonTitle}</FocusTitle>
        {view.lessonMeta && <FocusMeta>{view.lessonMeta}</FocusMeta>}
      </LabelledBlock>

      <ContextList>
        <ContextRow label="Class" value={sheet.grade} />
        <ContextRow label="Subject" value={sheet.subject} />
        <ContextRow label="Topic" value={sheet.topic} />
        <ContextRow label="Subtopic" value={sheet.subtopic} />
      </ContextList>
    </>
  );
}

/** Renders the H1 packet orientation screen before the live review opens. */
export function H1PacketIntro({ packet }: { packet: H1Packet }) {
  const { detail } = packet;
  const sheet = detail.reference_sheet;
  const copy = {
    continueLabel: "Start review",
    criteria: rubricLabels(detail.rubric),
    description:
      "Use the lesson context and objectives on the right, then review one take-home student revision note and score how well it stays aligned.",
    headline: `This is a take-home student revision note prepared by a teacher for a ${sheet.grade} ${sheet.subject} lesson on ${sheet.subtopic}.`,
    laneLabel: h1IntroView(detail).laneLabel,
  };
  const columns = {
    middle: <H1IntroMiddle detail={detail} />,
    objectives: (
      <>
        <ObjectivesHeading count={detail.objectives.length} />
        <ObjectivesPanel objectives={detail.objectives} />
      </>
    ),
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
