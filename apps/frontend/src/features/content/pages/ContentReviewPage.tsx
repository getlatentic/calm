import { useState } from "react";

import { Link, useRouter } from "@/shared/router";

import { RevisionSummary } from "@/shared/components/renderer/RevisionSummary";
import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { ContentChat } from "@/features/content-chat/ContentChat";
import { LessonPlanComparePanel } from "@/features/pack-review/components/LessonPlanComparePanel";
import { MissingPackPanel } from "@/features/pack-review/components/MissingPackPanel";
import { useReviewLessonPlan } from "@/features/pack-review/hooks/useReviewLessonPlan";

import { ContentView } from "../components/ContentView";
import { DownloadFileButton } from "../components/DownloadFileButton";
import { ReviewEvidence } from "../components/ReviewEvidence";
import {
  useApproveContent,
  useContent,
  useContentApprovals,
  useContentRevisions,
  useContentTypes,
  useRejectContent,
  useReviseContent,
} from "../hooks/useContent";
import { contentStatus, groundingLine } from "../status";
import { ContentItem, Origin } from "../types";

const ORIGINS: Record<Origin, string> = {
  teacher: "Written by the teacher",
  study_record: "From the study's record",
  generated: "Drafted by the app",
};

/** Reject a pending version, or withdraw an approved one, with the reason the teacher gives. */
function Rejection({ item }: { item: ContentItem }) {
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
    <div className="space-y-2">
      <label
        htmlFor="content-reason"
        className="text-sm font-semibold text-(--ink)"
      >
        Why? Your reason is kept with it.
      </label>
      <textarea
        id="content-reason"
        rows={2}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        className="w-full rounded-lg border border-(--line) p-2 text-sm outline-none focus:border-accent-deep"
      />
      {withdrawing &&
      item.type === "revision-note" &&
      item.level === "class" ? (
        <p className="text-xs text-(--muted)">
          The learners' notes made from this one are withdrawn with it.
        </p>
      ) : null}
      {reject.isError ? (
        <p className="text-xs text-(--danger-ink)">
          It changed since you opened it. Review the current version, then try
          again.
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button
          size="sm"
          isLoading={reject.isPending}
          disabled={reason.trim().length < 3}
          onClick={() =>
            reject.mutate({
              expectedVersion: item.version,
              reason: reason.trim(),
            })
          }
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

function Decision({ item }: { item: ContentItem }) {
  const approve = useApproveContent(item.id);
  const revise = useReviseContent(item.id);
  const [feedback, setFeedback] = useState("");
  const approved = item.review_status === "approved";
  const rejected = item.review_status === "rejected";
  const isClassTest = item.type === "class-test";
  const withdrawable = !(isClassTest && approved) && !rejected;

  return (
    <section className="space-y-3">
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
      <div className="flex flex-wrap items-start gap-2">
        <Button
          isLoading={approve.isPending}
          disabled={approved || rejected}
          onClick={() => approve.mutate(item.version)}
        >
          {isClassTest ? "Approve and send to students" : "Approve"}
        </Button>
        {withdrawable ? <Rejection item={item} /> : null}
      </div>
      {rejected ? (
        <p className="text-xs text-(--muted)">
          Rejected
          {item.review_reason
            ? `: ${item.review_reason.replace(/[.\s]+$/, "")}`
            : ""}
          . Revise it to review it again.
        </p>
      ) : null}

      {isClassTest && approved ? (
        <p className="text-xs text-(--muted)">
          Sent to students; it can no longer be revised.
        </p>
      ) : (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-(--ink)">
            Revise with feedback
          </summary>
          <div className="mt-2 space-y-2">
            <textarea
              id="content-feedback"
              rows={2}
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
        </details>
      )}
    </section>
  );
}

function History({ contentId }: { contentId: string }) {
  const revisions = useContentRevisions(contentId);
  const approvals = useContentApprovals(contentId);
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-base font-semibold text-(--ink)">
        History{" "}
        <span className="text-sm font-normal text-(--muted)">
          · {(revisions.data ?? []).length + (approvals.data ?? []).length}
        </span>
      </summary>
      <ul className="mt-2 space-y-2">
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
        <p className="mt-2 text-xs text-(--muted)">
          No revisions or approvals yet.
        </p>
      ) : null}
      <Link
        href={`/research/teacher/content/${contentId}/replay`}
        className="mt-3 inline-block text-sm font-semibold text-(--accent-deep) hover:underline"
      >
        Replay how it was made →
      </Link>
    </details>
  );
}

/** The lesson plan the note is built from, beside the note, so the teacher can judge its fidelity. */
function PlanBeside({ planVersionId }: { planVersionId: string }) {
  const plan = useReviewLessonPlan(planVersionId, true);
  return (
    <div className="relative max-h-[70dvh] overflow-y-auto overscroll-contain rounded-2xl border border-(--line) bg-white p-4 md:max-h-none md:min-h-0">
      {plan.isLoading ? (
        <p className="text-sm text-(--muted)">Loading lesson plan…</p>
      ) : plan.data ? (
        <LessonPlanComparePanel plan={plan.data} />
      ) : (
        <p className="text-sm text-(--danger-ink)">
          Couldn&apos;t load the lesson plan.
        </p>
      )}
    </div>
  );
}

/** Any content, read and decided on in one place: approve it, or revise it with feedback. */
export function ContentReviewPage({ contentId }: { contentId: string }) {
  const router = useRouter();
  const [section, setSection] = useState(0);
  const [comparing, setComparing] = useState(false);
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
    <main className="mx-auto grid w-full max-w-[96rem] gap-4 p-4 md:h-[88dvh] md:grid-cols-[minmax(0,1fr)_20rem] md:grid-rows-[minmax(0,1fr)] md:p-5">
      <div className="flex min-h-0 min-w-0 flex-col gap-3">
        <header className="flex shrink-0 flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-baseline gap-3">
              <button
                type="button"
                onClick={router.back}
                className="text-sm text-(--accent-deep) hover:underline"
              >
                ← Back
              </button>
              <p className="text-xs uppercase tracking-wide text-(--accent-deep)">
                {labels.get(item.type) ?? item.type}
                {item.level === "learner" ? " · for one learner" : ""}
              </p>
            </div>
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
              {grounding ? ` · ${grounding}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {item.type === "revision-note" ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setComparing((value) => !value)}
              >
                {comparing ? "Hide lesson plan" : "Compare with lesson plan"}
              </Button>
            ) : null}
            {item.has_file ? <DownloadFileButton contentId={item.id} /> : null}
            {item.read_only ? null : <ContentChat contentId={item.id} />}
          </div>
        </header>
        {comparing ? (
          <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
            <PlanBeside planVersionId={item.plan_version_id} />
            <div className="flex min-h-0 min-w-0 flex-col">
              <ContentView
                item={item}
                section={section}
                onSectionChange={setSection}
              />
            </div>
          </div>
        ) : (
          <ContentView
            item={item}
            section={section}
            onSectionChange={setSection}
          />
        )}
      </div>
      <aside className="relative divide-y divide-(--line) rounded-2xl border border-(--line) bg-(--surface) md:min-h-0 md:overflow-y-auto md:overscroll-contain">
        <div className="p-4">
          {item.read_only ? (
            <p className="text-sm text-(--ink-2)">
              This belongs to a concluded study. It can be read, and it will not
              change.
            </p>
          ) : (
            <Decision item={item} />
          )}
        </div>
        {item.type === "revision-note" &&
        item.level === "class" &&
        item.review_status === "approved" ? (
          <div className="p-4">
            <MissingPackPanel planVersionId={item.plan_version_id} />
          </div>
        ) : null}
        {item.review ? (
          <div className="p-4">
            <ReviewEvidence item={item} section={section} />
          </div>
        ) : null}
        <div className="p-4">
          <History contentId={item.id} />
        </div>
      </aside>
    </main>
  );
}
