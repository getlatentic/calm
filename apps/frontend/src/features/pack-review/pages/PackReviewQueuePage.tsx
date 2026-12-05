import { ErrorNote } from "@/features/evaluation/components/Notice";
import { RightPanel } from "@/shared/components/workspace/RightPanel";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

import { PendingPackList } from "../components/PendingPackList";
import { AgentHint, QueueHeader, QueueLayout, QueueSection } from "../components/QueueParts";
import { usePendingPacks } from "../hooks/usePendingPacks";

/**
 * The teacher's queue of personalised notes awaiting approval. A note lands here when its learner
 * answers the class test; the teacher opens one to read it, revise it and approve it.
 */
export default function PackReviewQueuePage() {
  const { packs, isLoading, isError } = usePendingPacks();
  const approved = usePendingPacks(undefined, "approved");

  const summary = isLoading
    ? ""
    : `${packs.length} to review. Each learner has one note per lesson. A learner sees their note once you approve it.`;

  const panel = (
    <RightPanel
      needs={[]}
      agent={<AgentHint>Each note has its own chat with the agent. Open a note to talk to it.</AgentHint>}
    />
  );

  return (
    <WorkspacePage panel={panel}>
      <QueueLayout>
        <QueueHeader title="Personalised notes">
          {summary}
        </QueueHeader>

        {isError && <ErrorNote>We couldn&apos;t load the notes. Please refresh in a moment.</ErrorNote>}

        <PendingPackList packs={packs} isLoading={isLoading} />

        <QueueSection label="Approved notes" title="Approved">
          <PendingPackList packs={approved.packs} isLoading={approved.isLoading} kind="approved" />
        </QueueSection>
      </QueueLayout>
    </WorkspacePage>
  );
}
