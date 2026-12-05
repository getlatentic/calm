import { RevisionSummary } from "@calm/react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

import { EmptyHistory, HistoryEntry, HistoryList } from "./HistoryParts";
import { useContentApprovals, useContentRevisions } from "../hooks/useContent";

function approvalText(version: number, approvedBy: string | null | undefined): string {
  const by = approvedBy ? ` by ${approvedBy}` : "";
  return `version ${version}${by}`;
}

/** Every revision and approval of a piece of content, . */
export function ContentHistory({ contentId }: { contentId: string }) {
  const revisions = useContentRevisions(contentId);
  const approvals = useContentApprovals(contentId);
  const revisionList = revisions.data ?? [];
  const approvalRows = (approvals.data ?? []).map((approval) => ({
    id: approval.id,
    text: approvalText(approval.approved_version, approval.approved_by),
  }));
  const count = revisionList.length + approvalRows.length;
  const isEmpty = count === 0;
  return (
    <Collapsible className="text-sm">
      <CollapsibleTrigger className="cursor-pointer text-left text-base font-semibold text-foreground">
        History <span className="text-sm font-normal text-muted-foreground">· {count}</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <HistoryList>
          {revisionList.map((revision) => (
            <HistoryEntry key={`r${revision.turn_number}`} label={`Revision ${revision.turn_number}:`}>
              {revision.feedback}
              {revision.summary && <RevisionSummary text={revision.summary} className="text-xs text-muted-foreground" />}
            </HistoryEntry>
          ))}
          {approvalRows.map((approval) => (
            <HistoryEntry key={approval.id} label="Approved">
              {approval.text}
            </HistoryEntry>
          ))}
        </HistoryList>
        {isEmpty && <EmptyHistory>No revisions or approvals yet.</EmptyHistory>}
      </CollapsibleContent>
    </Collapsible>
  );
}
