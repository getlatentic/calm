import { Card } from "@/shared/components/ui/Card";

import { CriterionScore, ComparativeJudgement } from "./types";
import { useStudyRatings } from "./useStudyRatings";

/** The study's criteria, named as the rating documents named them (`experiments/human_rating/protocol.py`). */
const CRITERIA: Record<string, string> = {
  curriculum_objective_alignment: "Curriculum-objective alignment",
  lesson_context_alignment: "Lesson-context alignment",
  instructional_quality: "Instructional quality",
  learner_evidence_alignment: "Learner-evidence alignment",
  adaptive_calibration: "Adaptive calibration",
  instructional_integrity: "Instructional integrity",
};

const criterion = (id: string) => CRITERIA[id] ?? id;

function byRater<T extends { rater: string }>(rows: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(row.rater, [...(groups.get(row.rater) ?? []), row]);
  return [...groups.entries()];
}

function Scores({ scores }: { scores: CriterionScore[] }) {
  return (
    <div className="space-y-4">
      {byRater(scores).map(([rater, rows]) => (
        <div key={rater} className="space-y-1">
          <p className="text-sm font-semibold text-(--ink)">
            {rater} · {rows[0].packet}
          </p>
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-(--muted)">
              <tr>
                <th className="py-1 pr-3">Objective</th>
                <th className="py-1 pr-3">Criterion</th>
                <th className="py-1 pr-3">Score</th>
                <th className="py-1">Comment</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={`${row.objective_index}-${row.criterion_id}`}
                  className="border-t border-(--line) align-top"
                >
                  <td className="py-1 pr-3">{row.objective_index}</td>
                  <td className="py-1 pr-3">{criterion(row.criterion_id)}</td>
                  <td className="py-1 pr-3 font-semibold">{row.score} / 5</td>
                  <td className="py-1 text-(--ink-2)">{row.comment ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

function Judgements({
  judgements,
  noteLabel,
}: {
  judgements: ComparativeJudgement[];
  noteLabel: string;
}) {
  return (
    <div className="space-y-4">
      {byRater(judgements).map(([rater, rows]) => (
        <div key={rater} className="space-y-1">
          <p className="text-sm font-semibold text-(--ink)">
            {rater} · {rows[0].packet} · {noteLabel} was shown as {rows[0].shown_as}
          </p>
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-(--muted)">
              <tr>
                <th className="py-1 pr-3">Objective</th>
                <th className="py-1 pr-3">Criterion</th>
                <th className="py-1 pr-3">Chose</th>
                <th className="py-1 pr-3">Favoured</th>
                <th className="py-1">Comment</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={`${row.objective_index}-${row.criterion_id}`}
                  className="border-t border-(--line) align-top"
                >
                  <td className="py-1 pr-3">{row.objective_index}</td>
                  <td className="py-1 pr-3">{criterion(row.criterion_id)}</td>
                  <td className="py-1 pr-3">{row.choice}</td>
                  <td className="py-1 pr-3 font-semibold">{row.favoured_condition ?? "neither"}</td>
                  <td className="py-1 text-(--ink-2)">{row.comment ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

/** What the study's raters recorded about one revision note, read only. */
export function StudyRatingsPanel({
  noteId,
  noteLabel = "this note",
}: {
  noteId: string;
  noteLabel?: string;
}) {
  const ratings = useStudyRatings(noteId);
  if (ratings.isLoading) return <p className="text-sm text-(--muted)">Loading the study&apos;s ratings…</p>;
  if (ratings.isError || !ratings.data) {
    return <p className="text-sm text-(--danger-ink)">Couldn&apos;t load the study&apos;s ratings.</p>;
  }
  const { scores, judgements } = ratings.data;
  return (
    <Card padding="lg" className="space-y-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
          The study&apos;s ratings · read only
        </p>
        <p className="text-sm text-(--muted)">
          {scores.length === 0 && judgements.length === 0
            ? "No rater was given this note."
            : "As the raters recorded them on the rating documents."}
        </p>
      </div>
      {scores.length > 0 ? <Scores scores={scores} /> : null}
      {judgements.length > 0 ? <Judgements judgements={judgements} noteLabel={noteLabel} /> : null}
    </Card>
  );
}
