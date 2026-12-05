import { useState } from "react";

import type { NeedsItem } from "@/shared/components/workspace/RightPanel";

import { ContentItem } from "@/features/content/types";
import { Button } from "@/shared/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Textarea } from "@/shared/components/ui/textarea";
import { ReasonAction } from "@/shared/components/workspace/ReasonAction";

import { useApproveContent, useRejectContent, useReviseContent } from "../hooks/useContent";
import { rejectionDetail } from "../lib/reviewReason";

/** Reject a pending version, or withdraw an approved one, with the reason the teacher gives. */
export function Rejection({ item }: { item: ContentItem }) {
  const reject = useRejectContent(item.id);
  const withdrawing = item.review_status === "approved";
  const verb = withdrawing ? "Withdraw approval" : "Reject";
  const error = reject.isError ? "It changed since you opened it. Review the current version, then try again." : null;
  const withdrawsLearnerNotes = withdrawing && item.type === "revision-note" && item.level === "class";
  const note = withdrawsLearnerNotes ? "The learners' notes made from this one are withdrawn with it." : undefined;
  return (
    <ReasonAction
      error={error}
      isPending={reject.isPending}
      note={note}
      verb={verb}
      onSubmit={(reason) => reject.mutate({ expectedVersion: item.version, reason })}
    />
  );
}

/** Say what to change in a few words; the version is revised and comes back for review. */
function ReviseWithFeedback({ item }: { item: ContentItem }) {
  const revise = useReviseContent(item.id);
  const [feedback, setFeedback] = useState("");
  const cannotSend = feedback.trim() === "";
  const send = () => revise.mutate(feedback.trim(), { onSuccess: () => setFeedback("") });
  return (
    <Collapsible className="text-sm">
      <CollapsibleTrigger className="cursor-pointer text-left font-semibold text-foreground">
        Revise with feedback
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-2">
        <Textarea
          id="content-feedback"
          placeholder="Say what to change; everything else is kept as it is."
          rows={2}
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
        />
        {revise.isError && <p className="text-xs text-destructive">The revision failed. Please try again.</p>}
        <Button
          disabled={cannotSend}
          isLoading={revise.isPending}
          size="sm"
          variant="secondary"
          onClick={send}
        >
          Send revision
        </Button>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Reject, ask the agent for changes, or approve: the way to decide on a version waiting for review. */
function DecisionActions({ item, openAgent }: { item: ContentItem; openAgent: () => void }) {
  const approve = useApproveContent(item.id);
  const approveLabel = item.type === "class-test" ? "Approve and send" : "Approve";
  return (
    <>
      {approve.isError && (
        <p className="w-full text-xs text-destructive">
          It changed since you opened it. Review the current version, then approve again.
        </p>
      )}
      <Rejection item={item} />
      <Button size="sm" variant="secondary" onClick={openAgent}>
        Ask for changes
      </Button>
      <Button isLoading={approve.isPending} size="sm" onClick={() => approve.mutate(item.version)}>
        {approveLabel}
      </Button>
    </>
  );
}

/** What waits on the teacher for this version, if anything: to decide on it, or to revise a rejected one. */
export function decisionOf(item: ContentItem, label: string, grounding: null | string): NeedsItem | null {
  if (item.read_only) return null;
  if (item.review_status === "rejected") {
    return {
      id: "rejected",
      title: `The ${label} was rejected`,
      detail: rejectionDetail(item.review_reason),
      body: <ReviseWithFeedback item={item} />,
      actions: ({ openAgent }) => (
        <Button size="sm" variant="secondary" onClick={openAgent}>
          Ask for changes
        </Button>
      ),
    };
  }
  if (item.review_status === "approved") return null;
  return {
    id: "decision",
    title: item.type === "class-test" ? "Approve and send to students?" : `Approve the ${label}?`,
    detail: grounding ?? (item.type === "class-test" ? "Once sent, it can no longer be revised." : undefined),
    body: item.type === "class-test" ? undefined : <ReviseWithFeedback item={item} />,
    actions: ({ openAgent }) => <DecisionActions item={item} openAgent={openAgent} />,
  };
}
