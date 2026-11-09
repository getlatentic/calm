import { useState } from "react";

import { Button } from "@/shared/components/ui/Button";
import type { NeedsItem } from "@/shared/components/workspace/RightPanel";

import { useApproveContent, useRejectContent, useReviseContent } from "../hooks/useContent";
import { ContentItem } from "../types";

/** Reject a pending version, or withdraw an approved one, with the reason the teacher gives. */
export function Rejection({ item }: { item: ContentItem }) {
  const reject = useRejectContent(item.id);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const withdrawing = item.review_status === "approved";
  const verb = withdrawing ? "Withdraw approval" : "Reject";

  if (!open) {
    return (
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        {verb}
      </Button>
    );
  }
  return (
    <div className="w-full space-y-2">
      <label htmlFor="content-reason" className="text-sm font-semibold text-(--ink)">
        Why? Your reason is kept with it.
      </label>
      <textarea
        id="content-reason"
        rows={2}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        className="w-full border border-(--line) p-2 text-sm outline-none focus:border-(--accent)"
      />
      {withdrawing && item.type === "revision-note" && item.level === "class" ? (
        <p className="text-xs text-(--ink-2)">The learners&apos; notes made from this one are withdrawn with it.</p>
      ) : null}
      {reject.isError ? (
        <p className="text-xs text-(--danger-ink)">
          It changed since you opened it. Review the current version, then try again.
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button
          size="sm"
          isLoading={reject.isPending}
          disabled={reason.trim().length < 3}
          onClick={() => reject.mutate({ expectedVersion: item.version, reason: reason.trim() })}
        >
          {verb}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** Say what to change in a few words; the version is revised and comes back for review. */
function ReviseWithFeedback({ item }: { item: ContentItem }) {
  const revise = useReviseContent(item.id);
  const [feedback, setFeedback] = useState("");
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-semibold text-(--ink)">Revise with feedback</summary>
      <div className="mt-2 space-y-2">
        <textarea
          id="content-feedback"
          rows={2}
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
          placeholder="Say what to change; everything else is kept as it is."
          className="w-full border border-(--line) p-2 text-sm outline-none focus:border-(--accent)"
        />
        {revise.isError ? (
          <p className="text-xs text-(--danger-ink)">The revision failed. Please try again.</p>
        ) : null}
        <Button
          size="sm"
          variant="secondary"
          isLoading={revise.isPending}
          disabled={!feedback.trim()}
          onClick={() => revise.mutate(feedback.trim(), { onSuccess: () => setFeedback("") })}
        >
          Send revision
        </Button>
      </div>
    </details>
  );
}

/** Reject, ask the agent for changes, or approve: the way to decide on a version waiting for review. */
function DecisionActions({ item, openAgent }: { item: ContentItem; openAgent: () => void }) {
  const approve = useApproveContent(item.id);
  return (
    <>
      {approve.isError ? (
        <p className="w-full text-xs text-(--danger-ink)">
          It changed since you opened it. Review the current version, then approve again.
        </p>
      ) : null}
      <Rejection item={item} />
      <Button size="sm" variant="secondary" onClick={openAgent}>
        Ask for changes
      </Button>
      <Button size="sm" isLoading={approve.isPending} onClick={() => approve.mutate(item.version)}>
        {item.type === "class-test" ? "Approve and send" : "Approve"}
      </Button>
    </>
  );
}

/** What waits on the teacher for this version, if anything: to decide on it, or to revise a rejected one. */
export function decisionOf(item: ContentItem, label: string, grounding: string | null): NeedsItem | null {
  if (item.read_only) return null;
  if (item.review_status === "rejected") {
    return {
      id: "rejected",
      title: `The ${label} was rejected`,
      detail: item.review_reason ? item.review_reason.replace(/[.\s]+$/, "") : "Ask the agent to revise it, then review it again.",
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
