import type { H1Packet } from "../hooks/useRaterPacket";

import { h1WorkspaceHeading } from "../services/h1PacketView";
import { H1RubricForm } from "./H1RubricForm";
import {
  LessonSummary,
  NotePane,
  ObjectivesInView,
  RatingPane,
  ReviewArea,
  SummaryActions,
  SummaryBar,
  WorkspaceLayout,
} from "./H1WorkspaceParts";
import { PacketBriefButton, WorksheetButton } from "./PacketActions";
import { ReviewPackPreview } from "./ReviewPackPreview";

/** Renders the H1 review workspace after the packet brief has been acknowledged. */
export function H1PacketWorkspace({ packet }: { packet: H1Packet }) {
  const { detail } = packet;
  const heading = h1WorkspaceHeading(detail);
  return (
    <WorkspaceLayout>
      <SummaryBar>
        <LessonSummary label={heading.label} title={heading.title} />
        <ObjectivesInView objectives={detail.objectives} />
        <SummaryActions>
          <WorksheetButton
            isLoading={packet.isDownloadingWorksheet}
            size="sm"
            onDownload={() => {
              void packet.downloadWorksheet();
            }}
          />
          <PacketBriefButton size="sm" onOpen={packet.reopenBrief} />
        </SummaryActions>
      </SummaryBar>

      <ReviewArea>
        <NotePane
          description="Read the teacher's note and keep the lesson brief available from the header when needed."
          title="Take-home student revision note"
        >
          <ReviewPackPreview
            showStepNavigator
            anchorPrefix={`candidate-${detail.evaluation_packet_id}`}
            pack={detail.candidate_pack}
            tone="candidate"
          />
        </NotePane>

        <RatingPane
          description="Score against the lesson objectives and scope while the pack stays in view."
          title="Rating"
        >
          <H1RubricForm
            detail={detail}
            isSaving={packet.isSaving}
            nextPacketHref={packet.nextPacketHref}
            onSubmit={packet.save}
          />
        </RatingPane>
      </ReviewArea>
    </WorkspaceLayout>
  );
}
