"use client";

import { ReplayRecord } from "../lib/results";

/** Reads a validation result's pass/fail for the replay table. */
function validationLabel(record: ReplayRecord): string {
  const result = record.validation_result;
  if (!result) {
    return "—";
  }
  return result.passed === true ? "passed" : "failed";
}

/**
 * The experiment replay panel: one row per condition run showing the reproducible
 * provenance (condition, learner, status, model/prompt/corpus versions, whether a
 * condition profile was captured, and the validation outcome). This is the
 * "replay of the experiment" — the auditable record behind each generated artefact.
 */
export function ExperimentReplayPanel({ replay }: { replay: ReplayRecord[] }) {
  if (replay.length === 0) {
    return <p className="text-sm text-[color:var(--muted)]">No condition runs to replay yet.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-y-1.5 text-left text-xs">
        <thead className="text-[color:var(--muted)]">
          <tr>
            <th className="px-3 py-2">Condition</th>
            <th className="px-3 py-2">Learner</th>
            <th className="px-3 py-2">Status</th>
            <th className="px-3 py-2">Model</th>
            <th className="px-3 py-2">Prompt / corpus</th>
            <th className="px-3 py-2">Profile</th>
            <th className="px-3 py-2">Validation</th>
          </tr>
        </thead>
        <tbody>
          {replay.map((record) => (
            <tr key={record.experiment_condition_run_id} className="bg-white/90">
              <td className="px-3 py-2 font-semibold text-[color:var(--ink)]">
                {record.hypothesis}·{record.condition_code}
              </td>
              <td className="px-3 py-2 text-[color:var(--muted)]">{record.learner_id ?? "—"}</td>
              <td className="px-3 py-2 text-[color:var(--muted)]">{record.status}</td>
              <td className="px-3 py-2 text-[color:var(--muted)]">{record.model_name ?? "—"}</td>
              <td className="px-3 py-2 text-[color:var(--muted)]">
                {record.prompt_version ?? "—"} / {record.retrieval_corpus_version ?? "—"}
              </td>
              <td className="px-3 py-2 text-[color:var(--muted)]">
                {record.condition_profile ? "captured" : "—"}
              </td>
              <td className="px-3 py-2 text-[color:var(--muted)]">{validationLabel(record)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
