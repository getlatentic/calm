"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { twMerge } from "tailwind-merge";

import {
  ArtefactJobStatus,
  summarizeJobs,
} from "@/features/post-class-review-packs/lib/reviewPack";

type ReviewPackStatusPanelProps = {
  batchId: string;
  jobs: ArtefactJobStatus[];
  jobsLoading: boolean;
  wsConnected: boolean;
  wsError: boolean;
  learnerNameById: Record<string, string>;
};

const statusTone = (status: string) => {
  const normalized = status.toLowerCase();
  if (normalized === "succeeded") return "bg-emerald-100 text-emerald-700";
  if (normalized === "running") return "bg-amber-100 text-amber-700";
  if (normalized === "failed") return "bg-rose-100 text-rose-700";
  return "bg-slate-100 text-slate-600";
};

export default function ReviewPackStatusPanel({
  batchId,
  jobs,
  jobsLoading,
  wsConnected,
  wsError,
  learnerNameById,
}: ReviewPackStatusPanelProps) {
  const summary = summarizeJobs(jobs);
  const [filter, setFilter] = useState<"all" | "active" | "done" | "failed">("all");
  const filteredJobs = useMemo(() => {
    if (filter === "done") return jobs.filter((job) => job.status === "succeeded");
    if (filter === "failed") return jobs.filter((job) => job.status === "failed");
    if (filter === "active")
      return jobs.filter((job) => job.status !== "succeeded" && job.status !== "failed");
    return jobs;
  }, [filter, jobs]);

  const total = summary.total || 0;
  const segments = [
    { key: "succeeded", count: summary.succeeded, className: "bg-emerald-400" },
    { key: "running", count: summary.running, className: "bg-amber-300" },
    { key: "queued", count: summary.queued, className: "bg-slate-300" },
    { key: "failed", count: summary.failed, className: "bg-rose-400" },
  ];
  const filterOptions = [
    { key: "all", label: "All", count: summary.total },
    { key: "active", label: "In progress", count: summary.running + summary.queued },
    { key: "done", label: "Completed", count: summary.succeeded },
    { key: "failed", label: "Failed", count: summary.failed },
  ] as const;

  return (
    <section className="rounded-[28px] border border-[color:var(--line)] bg-white/85 p-6 shadow-[0_24px_60px_rgba(18,16,22,0.08)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[color:var(--ink)]">Review pack status</h3>
          <p className="mt-1 text-sm text-[color:var(--muted)]">
            Batch {batchId} · {summary.succeeded} done · {summary.running} running ·{" "}
            {summary.queued} queued · {summary.failed} failed
          </p>
        </div>
        <div
          className={twMerge(
            "rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em]",
            wsConnected
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : wsError
                ? "border-amber-200 bg-amber-50 text-amber-700"
                : "border-slate-200 bg-slate-50 text-slate-600"
          )}
        >
          {wsConnected ? "Live updates" : wsError ? "Reconnecting" : "Waiting"}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
            {total === 0 && <div className="h-full w-full bg-slate-200" />}
            {total > 0 &&
              segments.map((segment) =>
                segment.count > 0 ? (
                  <div
                    key={segment.key}
                    className={twMerge("h-full shrink-0", segment.className)}
                    style={{ width: `${Math.round((segment.count / total) * 100)}%` }}
                  />
                ) : null
              )}
          </div>
          <div className="text-xs text-[color:var(--muted)]">
            {total === 0 ? "Waiting for jobs to start." : `${summary.succeeded} of ${total} done`}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {filterOptions.map((option) => {
            const active = filter === option.key;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => setFilter(option.key)}
                className={twMerge(
                  "rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] transition",
                  active
                    ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)] text-[color:var(--accent-deep)]"
                    : "border-[color:var(--line)] text-[color:var(--muted)] hover:text-[color:var(--ink)]"
                )}
              >
                {option.label} ({option.count})
              </button>
            );
          })}
        </div>
      </div>

      {jobsLoading && <p className="mt-4 text-sm text-[color:var(--muted)]">Loading jobs…</p>}

      {!jobsLoading && filteredJobs.length === 0 && (
        <p className="mt-4 text-sm text-[color:var(--muted)]">
          No jobs in this filter yet.
        </p>
      )}

      {filteredJobs.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-separate border-spacing-y-2 text-left text-sm">
            <thead className="text-[color:var(--muted)]">
              <tr>
                <th className="px-3">Learner</th>
                <th className="px-3">Status</th>
                <th className="px-3">Pack</th>
                <th className="px-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredJobs.map((job) => {
                const learnerLabel = job.student_id
                  ? learnerNameById[job.student_id] ?? job.student_id
                  : "—";
                return (
                  <tr
                    key={job.artefact_build_job_id}
                    className="rounded-2xl bg-white/90 shadow-[0_10px_24px_rgba(18,16,22,0.06)]"
                  >
                    <td className="px-3 py-2">
                      <div className="font-semibold text-[color:var(--ink)]">{learnerLabel}</div>
                      <div className="text-xs text-[color:var(--muted)]">{job.artefact_build_job_id}</div>
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={twMerge(
                          "rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em]",
                          statusTone(job.status || "queued")
                        )}
                      >
                        {job.status || "queued"}
                      </span>
                      {job.error_message && (
                        <div className="mt-2 text-xs text-rose-700">{job.error_message}</div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs text-[color:var(--muted)]">
                      {job.artefact_id ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      {job.artefact_id ? (
                        <Link
                          className="rounded-full border border-[color:var(--line)] px-3 py-1 text-xs font-semibold text-[color:var(--ink)] transition hover:border-[color:var(--accent)]"
                          href={`/teacher/lesson-preview/${job.artefact_id}`}
                        >
                          Preview
                        </Link>
                      ) : (
                        <span className="text-xs text-[color:var(--muted)]">Pending</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
