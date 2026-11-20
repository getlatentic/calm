import { RevisionSummary } from "@calm/react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

import { useContentApprovals, useContentRevisions } from "../hooks/useContent";

/** Every revision and approval of a piece of content, . */
export function ContentHistory({ contentId }: { contentId: string }) {
  const revisions = useContentRevisions(contentId);
  const approvals = useContentApprovals(contentId);
  const count = (revisions.data ?? []).length + (approvals.data ?? []).length;
  return (
    <Collapsible className="text-sm">
      <CollapsibleTrigger className="cursor-pointer text-left text-base font-semibold text-foreground">
        History <span className="text-sm font-normal text-muted-foreground">· {count}</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-2 space-y-2">
          {(revisions.data ?? []).map((revision) => (
            <li key={`r${revision.turn_number}`}>
              <span className="font-semibold">Revision {revision.turn_number}:</span> {revision.feedback}
              {revision.summary ? (
                <RevisionSummary text={revision.summary} className="text-xs text-muted-foreground" />
              ) : null}
            </li>
          ))}
          {(approvals.data ?? []).map((approval) => (
            <li key={approval.id}>
              <span className="font-semibold">Approved</span> version {approval.approved_version}
              {approval.approved_by ? ` by ${approval.approved_by}` : ""}
            </li>
          ))}
        </ul>
        {count === 0 ? <p className="mt-2 text-xs text-muted-foreground">No revisions or approvals yet.</p> : null}
      </CollapsibleContent>
    </Collapsible>
  );
}
