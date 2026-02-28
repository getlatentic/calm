"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { twMerge } from "tailwind-merge";
import { apiFetch } from "@/shared/api/client";
import PersonalizationInfoCards from "@/features/personalization/components/PersonalizationInfoCards";
import PersonalizationStatusPanel from "@/features/personalization/components/PersonalizationStatusPanel";
import { usePersonalizationBatch } from "@/features/personalization/hooks/usePersonalizationBatch";
import {
  BatchPersonalizationResponse,
  PaginatedStudentResponse,
  PlanVersionSummary,
  StudentSummary,
  buildPlanVersionQuery,
  buildStudentScopeQuery,
  getLessonMeta,
  getLessonSubtitle,
  getLessonTitle,
  getStudentScopeLabel,
  resolveTrack,
  selectPlanVersion,
} from "@/features/personalization/lib/personalization";
type CreatePersonalizationPageProps = {
  planVersionId: string;
};
export default function CreatePersonalizationPage({
  planVersionId,
}: CreatePersonalizationPageProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);
  const planVersionsQuery = useQuery({
    queryKey: ["personalizationPlanVersion", planVersionId],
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
    () => getStudentScopeLabel(planVersion, track),
    [planVersion, track]
  );
  const studentScopeQuery = useMemo(
    () => buildStudentScopeQuery(planVersion, track, 100),
    [planVersion, track]
  );
  const studentsQuery = useQuery({
    queryKey: ["personalizationStudents", studentScopeQuery],
    queryFn: async () => {
      const res = await apiFetch<PaginatedStudentResponse>(
        `/personalization/students?${studentScopeQuery}`
      );
      return res.data;
    },
    enabled: Boolean(planVersion?.grade && track),
  });
  const { jobs, jobsLoading, wsConnected, wsError } =
    usePersonalizationBatch(batchId);
  const studentNameById = useMemo(() => {
    const map: Record<string, string> = {};
    studentsQuery.data?.forEach((student) => {
      map[student.student_id] = student.full_name;
    });
    return map;
  }, [studentsQuery.data]);
  const batchMutation = useMutation({
    mutationFn: () =>
      apiFetch<BatchPersonalizationResponse>("/personalization/batches", {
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
      setStatusMessage(
        "Personalization started. Packs will appear as they finish."
      );
    },
    onError: (error) => {
      setStatusMessage(
        error instanceof Error
          ? error.message
          : "Personalization could not start."
      );
    },
  });

  const studentCount = studentsQuery.data?.length ?? 0;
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
            Phase 3 · Personalize
          </div>
          <h1 className="mt-4 text-3xl font-semibold text-[color:var(--ink)] sm:text-4xl">
            Personalize this lesson for your students.
          </h1>
          <p className="mt-3 text-sm text-[color:var(--muted)] sm:text-base">
            Generate tailored packs from the lesson you approved, ready to share
            with your class.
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
            {batchMutation.isPending
              ? "Starting..."
              : "Generate personalized packs"}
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
            We couldn’t find that lesson. Open personalization from Lesson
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
        <PersonalizationStatusPanel
          batchId={batchId}
          jobs={jobs}
          jobsLoading={jobsLoading}
          wsConnected={wsConnected}
          wsError={wsError}
          studentNameById={studentNameById}
        />
      )}

      <PersonalizationInfoCards
        studentCount={studentCount}
        scopeLabel={scopeLabel}
        studentsLoading={studentsQuery.isLoading}
      />
    </main>
  );
}
