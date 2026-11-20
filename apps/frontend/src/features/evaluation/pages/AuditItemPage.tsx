import { Link } from "@/shared/router";
import { useRouter } from "@/shared/router";

import { Card, CardContent } from "@/shared/components/ui/card";
import { TextbookImage } from "@calm/react";

import { AuditMarkdown } from "../components/AuditMarkdown";
import { AuditRatingForm } from "../components/AuditRatingForm";
import { useAuditItem, useAuditQueue, useSaveAuditRating } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

/** Source-grounding audit workspace for one audit item (excerpt vs cited source). */
export function AuditItemPage({ auditItemId }: { auditItemId: string }) {
  const router = useRouter();
  const { session, isHydrated } = useRaterSession();
  const itemQuery = useAuditItem(auditItemId, session?.rater_id);
  const queueQuery = useAuditQueue(session?.rater_id);
  const saveMutation = useSaveAuditRating(auditItemId, session?.rater_id);
  const detail = itemQuery.data;

  // After scoring, advance to the next unrated audit item (or back to the queue
  // when none remain) — matching the H1/H2 "save and open next" flow.
  const nextItem = (queueQuery.data ?? []).find(
    (item) => item.audit_item_id !== auditItemId && !item.rated,
  );
  const goToNext = () => {
    router.push(
      nextItem ? `/research/rater/audit/${nextItem.audit_item_id}` : "/research/rater/audit",
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex items-center justify-between">
        <Link
          className="text-sm font-semibold text-primary hover:underline"
          href="/research/rater/audit"
        >
          ← Audit queue
        </Link>
      </div>

      {!isHydrated ? (
        <p className="text-sm text-muted-foreground">Restoring rater workspace…</p>
      ) : !session ? (
        <p className="text-sm text-muted-foreground">
          Open the <Link className="underline" href="/research/rater/audit">audit queue</Link> to sign in first.
        </p>
      ) : itemQuery.isLoading || !detail ? (
        <ContentSkeleton label="Loading audit item" />
      ) : (
        <div className="space-y-4">
          <Card><CardContent className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Lesson objective
            </p>
            <p className="text-sm text-foreground">
              {detail.objective_text ?? detail.lesson_objective_id ?? "—"}
            </p>
            {detail.scope_boundary ? (
              <p className="text-xs text-muted-foreground/70">Scope: {detail.scope_boundary}</p>
            ) : null}
          </CardContent></Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card><CardContent className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Generated excerpt
              </p>
              <AuditMarkdown text={detail.generated_excerpt ?? ""} tone="ink" />
            </CardContent></Card>
            <Card><CardContent className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Cited source {detail.source_record_id ? `(${detail.source_record_id})` : ""}
              </p>
              <AuditMarkdown
                text={
                  detail.source_excerpt ?? "Source snippet unavailable — consult the textbook."
                }
                tone="muted"
              />
              {detail.figure_url ? (
                <figure className="mt-2 flex flex-col items-center rounded-md border border-border bg-[color:var(--surface-sunken)] p-3">
                  <TextbookImage
                    src={detail.figure_url}
                    alt={detail.figure_caption ?? "Cited textbook figure"}
                    className="max-h-64 rounded"
                  />
                  {detail.figure_caption ? (
                    <figcaption className="mt-2 text-xs italic text-muted-foreground">
                      {detail.figure_caption}
                    </figcaption>
                  ) : null}
                </figure>
              ) : null}
            </CardContent></Card>
          </div>

          <Card><CardContent className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Source-grounding score</h2>
            <p className="text-xs text-muted-foreground">
              0 = fail · 1 = partial/unclear · 2 = pass. Judge the source against the excerpt only.
            </p>
            <AuditRatingForm
              detail={detail}
              isSaving={saveMutation.isPending}
              onSubmit={(payload) =>
                saveMutation.mutateAsync(payload).then(() => {
                  goToNext();
                })
              }
            />
          </CardContent></Card>
        </div>
      )}
    </main>
  );
}
