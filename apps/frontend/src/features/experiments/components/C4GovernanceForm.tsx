"use client";

import { useForm } from "react-hook-form";

import { Button } from "@/shared/components/ui/Button";

import { useRecordC4Governance } from "../hooks/useExperimentResults";

const DECISIONS = [
  { value: "accepted", label: "Accept" },
  { value: "regenerate", label: "Request regeneration" },
  { value: "rejected", label: "Reject" },
  { value: "accepted_after_regeneration", label: "Accept after regeneration" },
];

const ISSUE_CATEGORIES = [
  { value: "", label: "— none —" },
  { value: "missing_objective", label: "Missing objective" },
  { value: "weak_explanation", label: "Weak explanation" },
  { value: "source_issue", label: "Source issue" },
  { value: "scope_drift", label: "Scope drift" },
  { value: "too_difficult", label: "Too difficult" },
  { value: "formatting_usability", label: "Formatting / usability" },
];

type FormValues = {
  teacher_decision: string;
  issue_category: string;
  teacher_comment: string;
  regeneration_count: number;
  changed: boolean;
  review_time_seconds: string;
};

const FIELD =
  "w-full border border-(--line-2) bg-(--surface) px-2.5 py-1.5 text-sm text-(--ink) focus:border-(--accent) focus:outline-hidden";
const LABEL = "block text-xs font-medium text-(--ink-2)";

/**
 * Teacher-governance kit: record a C4 review decision. This drives the C4 teacher
 * gate (accept approves the pack and unblocks H2) and is descriptive governance
 * evidence — it is NOT part of the H1 rater score.
 */
export function C4GovernanceForm({ experimentId }: { experimentId: string }) {
  const mutation = useRecordC4Governance(experimentId);
  const { register, handleSubmit, reset, formState } = useForm<FormValues>({
    defaultValues: {
      teacher_decision: "accepted",
      issue_category: "",
      teacher_comment: "",
      regeneration_count: 0,
      changed: false,
      review_time_seconds: "",
    },
  });

  const onSubmit = (values: FormValues) =>
    mutation.mutate(
      {
        teacher_decision: values.teacher_decision,
        issue_category: values.issue_category || null,
        teacher_comment: values.teacher_comment.trim() || null,
        regeneration_count: Number(values.regeneration_count) || 0,
        changed: values.changed,
        review_time_seconds: values.review_time_seconds
          ? Number(values.review_time_seconds)
          : null,
      },
      { onSuccess: () => reset() }
    );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1">
          <span className={LABEL}>Decision</span>
          <select className={FIELD} {...register("teacher_decision")}>
            {DECISIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className={LABEL}>Issue category</span>
          <select className={FIELD} {...register("issue_category")}>
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className={LABEL}>Regenerations</span>
          <input type="number" min={0} className={FIELD} {...register("regeneration_count")} />
        </label>
        <label className="space-y-1">
          <span className={LABEL}>Review time (seconds)</span>
          <input type="number" min={0} className={FIELD} {...register("review_time_seconds")} />
        </label>
      </div>
      <label className="space-y-1 block">
        <span className={LABEL}>Comment</span>
        <textarea rows={2} className={FIELD} {...register("teacher_comment")} />
      </label>
      <label className="flex items-center gap-2 text-sm text-(--ink-2)">
        <input type="checkbox" {...register("changed")} />
        Pack was edited before acceptance
      </label>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" isLoading={mutation.isPending}>
          Record decision
        </Button>
        {mutation.isSuccess ? (
          <span className="text-xs text-(--success)">Decision recorded.</span>
        ) : null}
        {mutation.isError ? (
          <span className="text-xs text-(--danger)">
            Couldn&apos;t record — research-manager access required.
          </span>
        ) : null}
      </div>
      <p className="text-xs text-(--faint)">
        Governance evidence only — separate from the H1 rater score.{" "}
        {formState.isDirty ? "Unsaved changes." : null}
      </p>
    </form>
  );
}
