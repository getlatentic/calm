import { useState } from "react";

import { useRouter } from "@/shared/router";

import { RevisionSummary } from "@/shared/components/renderer/RevisionSummary";
import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { ContentChat } from "@/features/content-chat/ContentChat";

import { ContentView } from "../components/ContentView";
import {
  useApproveContent,
  useContent,
  useContentApprovals,
  useContentRevisions,
  useContentTypes,
  useReviseContent,
} from "../hooks/useContent";
import { contentStatus, groundingLine } from "../status";
import { ContentItem, Origin } from "../types";

const ORIGINS: Record<Origin, string> = {
  teacher: "Written by the teacher",
  study_record: "From the study's record",
  generated: "Drafted by the app",
};

function Decision({ item }: { item: ContentItem }) {
  const approve = useApproveContent(item.id);
  const revise = useReviseContent(item.id);
  const [feedback, setFeedback] = useState("");
  const approved = item.review_status === "approved";
  const isClassTest = item.type === "class-test";

  return (
    <section className="space-y-3 rounded-2xl border border-(--line) bg-(--surface) p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-(--ink)">Your decision</h2>
        <Badge variant={contentStatus(item).variant}>
          {contentStatus(item).label}
        </Badge>
      </div>
      {approve.isError ? (
        <p className="text-xs text-(--danger-ink)">
          It changed since you opened it. Review the current version, then
          approve again.
        </p>
      ) : null}
      <Button
        isLoading={approve.isPending}
        disabled={approved}
        onClick={() => approve.mutate(item.version)}
      >
        {isClassTest ? "Approve and send to students" : "Approve"}
      </Button>
      {isClassTest && approved ? (
        <p className="text-xs text-(--muted)">
          Sent to students; it can no longer be revised.
        </p>
      ) : (
        <div className="space-y-2">
          <label
            htmlFor="content-feedback"
            className="text-sm font-semibold text-(--ink)"
          >
            Revise with feedback
          </label>
          <textarea
            id="content-feedback"
            rows={3}
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            placeholder="Say what to change; everything else is kept as it is."
            className="w-full rounded-lg border border-(--line) p-2 text-sm outline-none focus:border-accent-deep"
          />
          {revise.isError ? (
            <p className="text-xs text-(--danger-ink)">
              The revision failed — please try again.
            </p>
          ) : null}
          <Button
            size="sm"
            variant="secondary"
            isLoading={revise.isPending}
            disabled={!feedback.trim()}
            onClick={() =>
              revise.mutate(feedback.trim(), {
                onSuccess: () => setFeedback(""),
              })
            }
          >
            Send revision
          </Button>
        </div>
      )}
    </section>
  );
}

function History({ contentId }: { contentId: string }) {
  const revisions = useContentRevisions(contentId);
  const approvals = useContentApprovals(contentId);
  return (
    <section className="space-y-3 rounded-2xl border border-(--line) bg-(--surface) p-5 text-sm">
      <h2 className="text-base font-semibold text-(--ink)">History</h2>
      <ul className="space-y-2">
        {(revisions.data ?? []).map((revision) => (
          <li key={`r${revision.turn_number}`}>
            <span className="font-semibold">
              Revision {revision.turn_number}:
            </span>{" "}
            {revision.feedback}
            {revision.summary ? (
              <RevisionSummary
                text={revision.summary}
                className="text-xs text-(--muted)"
              />
            ) : null}
          </li>
        ))}
        {(approvals.data ?? []).map((approval) => (
          <li key={approval.id}>
            <span className="font-semibold">Approved</span> version{" "}
            {approval.approved_version}
            {approval.approved_by ? ` by ${approval.approved_by}` : ""}
          </li>
        ))}
      </ul>
      {(revisions.data ?? []).length + (approvals.data ?? []).length === 0 ? (
        <p className="text-xs text-(--muted)">No revisions or approvals yet.</p>
      ) : null}
    </section>
  );
}

/** Any content, read and decided on in one place: approve it, or revise it with feedback. */
export function ContentReviewPage({ contentId }: { contentId: string }) {
  const router = useRouter();
  const query = useContent(contentId);
  const item = query.data;
  const types = useContentTypes();
  const labels = new Map(types.data?.map((type) => [type.type, type.label]));

  if (query.isLoading) {
    return (
      <main className="mx-auto max-w-3xl p-8 text-sm text-(--muted)">
        Loading…
      </main>
    );
  }
  if (query.isError || !item) {
    return (
      <main className="mx-auto max-w-3xl p-8 text-center">
        <h1 className="text-xl font-semibold text-(--ink)">Not found</h1>
      </main>
    );
  }
  const spec = item.provenance.specification;
  const grounding = groundingLine(item.provenance);
  return (
    <main className="mx-auto grid w-full max-w-[78rem] gap-6 p-6 md:grid-cols-[minmax(0,1fr)_22rem] md:p-8">
      <div className="space-y-4">
        <button
          type="button"
          onClick={router.back}
          className="text-sm text-(--accent-deep) hover:underline"
        >
          ← Back
        </button>
        <header className="space-y-1">
          <p className="text-sm uppercase tracking-wide text-(--accent-deep)">
            {labels.get(item.type) ?? item.type}
            {item.level === "learner" ? " · for one learner" : ""}
          </p>
          <p className="text-xs text-(--muted)">
            {item.provenance.origin
              ? `${ORIGINS[item.provenance.origin]} · `
              : ""}
            Version {item.version}
            {spec ? ` · spec revision ${spec.revision}` : ""}
            {item.provenance.pipeline
              ? ` · pipeline ${item.provenance.pipeline}`
              : ""}
            {item.provenance.generator &&
            item.provenance.generator.ref !== "builtin"
              ? ` · generator ${item.provenance.generator.ref}`
              : ""}
          </p>
          {grounding ? (
            <p className="text-xs text-(--muted)">{grounding}</p>
          ) : null}
        </header>
        {item.read_only ? null : <ContentChat contentId={item.id} />}
        <ContentView item={item} />
      </div>
      <aside className="space-y-4">
        {item.read_only ? (
          <p className="rounded-2xl border border-(--line) bg-(--surface) p-5 text-sm text-(--ink-2)">
            This belongs to a concluded study. It can be read, and it will not
            change.
          </p>
        ) : (
          <Decision item={item} />
        )}
        <History contentId={item.id} />
      </aside>
    </main>
  );
}
