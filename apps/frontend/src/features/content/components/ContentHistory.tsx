import { RevisionSummary } from "@calm/react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

import { useContentApprovals, useContentRevisions } from "../hooks/useContent";
import { EmptyHistory, HistoryEntry, HistoryList } from "./HistoryParts";

function approvalText(version: number, approvedBy: null | string | undefined): string {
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
              {revision.summary && (
                <RevisionSummary className="text-xs text-muted-foreground" text={revision.summary} />
              )}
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
