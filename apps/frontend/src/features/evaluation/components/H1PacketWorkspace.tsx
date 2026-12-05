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
            onDownload={packet.downloadWorksheet}
            size="sm"
          />
          <PacketBriefButton onOpen={packet.reopenBrief} size="sm" />
        </SummaryActions>
      </SummaryBar>

      <ReviewArea>
        <NotePane
          title="Take-home student revision note"
          description="Read the teacher's note and keep the lesson brief available from the header when needed."
        >
          <ReviewPackPreview
            anchorPrefix={`candidate-${detail.evaluation_packet_id}`}
            pack={detail.candidate_pack}
            showStepNavigator
            tone="candidate"
          />
        </NotePane>

        <RatingPane
          title="Rating"
          description="Score against the lesson objectives and scope while the pack stays in view."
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
