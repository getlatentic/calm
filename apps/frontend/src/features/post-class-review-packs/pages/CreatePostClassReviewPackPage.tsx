"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { twMerge } from "tailwind-merge";
import { apiFetch } from "@/shared/api/client";
import ReviewPackInfoCards from "@/features/post-class-review-packs/components/ReviewPackInfoCards";
import ReviewPackStatusPanel from "@/features/post-class-review-packs/components/ReviewPackStatusPanel";
import { useReviewPackBatch } from "@/features/post-class-review-packs/hooks/useReviewPackBatch";
import {
  ReviewPackBatchResponse,
  PaginatedLearnerResponse,
  PlanVersionSummary,
  buildPlanVersionQuery,
  buildLearnerScopeQuery,
  getLessonMeta,
  getLessonSubtitle,
  getLessonTitle,
  getLearnerScopeLabel,
  resolveTrack,
  selectPlanVersion,
} from "@/features/post-class-review-packs/lib/reviewPack";
type CreatePostClassReviewPackPageProps = {
  planVersionId: string;
};
export function CreatePostClassReviewPackPage({
  planVersionId,
}: CreatePostClassReviewPackPageProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);
  const planVersionsQuery = useQuery({
    queryKey: ["reviewPackPlanVersion", planVersionId],
    queryFn: () =>
      apiFetch<PlanVersionSummary[]>(buildPlanVersionQuery(planVersionId)),
    enabled: Boolean(planVersionId),
  });
  const planVersion = useMemo(
    () => selectPlanVersion(planVersionsQuery.data ?? [], planVersionId),
    [planVersionsQuery.data, planVersionId]
  );
  const track = useMemo(() => resolveTrack(planVersion), [planVersion]);
  const lessonTitle = useMemo(() => getLessonTitle(planVersion), [planVersion]);
  const lessonSubtitle = useMemo(
    () => getLessonSubtitle(planVersion),
    [planVersion]
  );
  const metaItems = useMemo(() => getLessonMeta(planVersion), [planVersion]);
  const scopeLabel = useMemo(
    () => getLearnerScopeLabel(planVersion, track),
    [planVersion, track]
  );
  const learnerScopeQuery = useMemo(
    () => buildLearnerScopeQuery(planVersion, track, 100),
    [planVersion, track]
  );
  const learnersQuery = useQuery({
    queryKey: ["reviewPackLearners", learnerScopeQuery],
    queryFn: async () => {
      const res = await apiFetch<PaginatedLearnerResponse>(
        `/learners?${learnerScopeQuery}`
      );
      return res.data;
    },
    enabled: Boolean(planVersion?.grade && track),
  });
  const { jobs, jobsLoading, wsConnected, wsError } =
    useReviewPackBatch(batchId);
  const learnerNameById = useMemo(() => {
    const map: Record<string, string> = {};
    learnersQuery.data?.forEach((learner) => {
      map[learner.student_id] = learner.full_name;
    });
    return map;
  }, [learnersQuery.data]);
  const batchMutation = useMutation({
    mutationFn: () =>
      apiFetch<ReviewPackBatchResponse>("/artefacts/post-class-review-packs/plans/batches", {
        method: "POST",
        body: JSON.stringify({
          plan_version_id: planVersionId,
          grade: planVersion?.grade,
          track,
          field_of_study: null,
          class_id: null,
        }),
      }),
    onSuccess: (data) => {
      setBatchId(data.batch_id);
      setStatusMessage("Review pack generation started. Packs will appear as they finish.");
    },
    onError: (error) => {
      setStatusMessage(
        error instanceof Error
          ? error.message
          : "Review pack generation could not start."
      );
    },
  });

  const learnerCount = learnersQuery.data?.length ?? 0;
  const isReady = Boolean(planVersion && track && planVersion?.grade);
  const buttonClass = twMerge(
    "rounded-full bg-[color:var(--accent)] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_12px_24px_rgba(227,111,43,0.25)] transition",
    (!isReady || batchMutation.isPending) && "cursor-not-allowed opacity-60"
  );
  const statusClass = twMerge(
    "mt-4 rounded-2xl border px-4 py-3 text-sm",
    batchMutation.isError
      ? "border-rose-200 bg-rose-50 text-rose-700"
      : "border-emerald-200 bg-emerald-50 text-emerald-700"
  );

  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 px-6 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-[640px]">
          <div className="inline-flex items-center gap-2 rounded-full bg-[color:var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[color:var(--accent-deep)]">
            Phase 3 · Review Packs
          </div>
          <h1 className="mt-4 text-3xl font-semibold text-[color:var(--ink)] sm:text-4xl">
            Create review packs for your learners.
          </h1>
          <p className="mt-3 text-sm text-[color:var(--muted)] sm:text-base">
            Generate tailored packs from the lesson you approved, ready to share with your class.
          </p>
        </div>
        <Link
          className="rounded-full border border-[color:var(--line)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--muted)] transition hover:border-[color:var(--accent)] hover:text-[color:var(--accent-deep)]"
          href="/teacher/lesson-preview"
        >
          Back to lesson preview
        </Link>
      </header>
      <section className="rounded-[28px] border border-[color:var(--line)] bg-white/85 p-6 shadow-[0_24px_60px_rgba(18,16,22,0.08)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
              Lesson focus
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-[color:var(--ink)] sm:text-3xl">
              {lessonTitle}
            </h2>
            {lessonSubtitle && (
              <p className="mt-2 text-sm text-[color:var(--muted)]">
                {lessonSubtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            className={buttonClass}
            onClick={() => batchMutation.mutate()}
            disabled={!isReady || batchMutation.isPending}
          >
            {batchMutation.isPending ? "Starting..." : "Generate review packs"}
          </button>
        </div>

        {planVersionsQuery.isLoading && (
          <p className="mt-4 text-sm text-[color:var(--muted)]">
            Loading lesson details…
          </p>
        )}
        {planVersionsQuery.isError && (
          <p className="mt-4 text-sm text-rose-700">
            We couldn’t load the lesson details. Try again in a moment.
          </p>
        )}
        {planVersionsQuery.isSuccess && !planVersion && (
          <p className="mt-4 text-sm text-rose-700">
            We couldn’t find that lesson. Open review packs from Lesson
            Preview.
          </p>
        )}

        {metaItems.length > 0 && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {metaItems.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-[color:var(--line)] bg-white/70 px-4 py-3"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                  {item.label}
                </p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--ink)]">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        )}

        {statusMessage && <div className={statusClass}>{statusMessage}</div>}
      </section>

      {batchId && (
      <ReviewPackStatusPanel
        batchId={batchId}
        jobs={jobs}
        jobsLoading={jobsLoading}
        wsConnected={wsConnected}
        wsError={wsError}
        learnerNameById={learnerNameById}
      />
    )}

      <ReviewPackInfoCards
        learnerCount={learnerCount}
        scopeLabel={scopeLabel}
        learnersLoading={learnersQuery.isLoading}
      />
    </main>
  );
}
