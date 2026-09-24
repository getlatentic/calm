import { Link } from "@/shared/router";

import { StudyRatingsTally } from "./types";

export type RatedLesson = { experimentId: string; code: string; planVersionId: string };

/** The study's ratings across its lessons, as imported: counts only, each lesson linked. */
export function StudyRatingsRollup({
  lessons,
  tallies,
}: {
  lessons: RatedLesson[];
  tallies: StudyRatingsTally[];
}) {
  const byVersion = new Map(tallies.map((tally) => [tally.plan_version_id, tally]));
  const scores = tallies.reduce((sum, tally) => sum + tally.scores, 0);
  const judgements = tallies.reduce((sum, tally) => sum + tally.judgements, 0);
  return (
    <div className="space-y-3">
      <p className="text-sm text-(--muted)">
        {scores} Part 1 scores and {judgements} Part 2 judgements, as the raters recorded them on
        the rating documents. Read each one beside the note it rates.
      </p>
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-(--muted)">
          <tr>
            <th className="py-1 pr-3">Lesson</th>
            <th className="py-1 pr-3">Part 1 scores</th>
            <th className="py-1 pr-3">Part 2 judgements</th>
            <th className="py-1">Raters</th>
          </tr>
        </thead>
        <tbody>
          {lessons.map((lesson) => {
            const tally = byVersion.get(lesson.planVersionId);
            return (
              <tr key={lesson.experimentId} className="border-t border-(--line)">
                <td className="py-1 pr-3">
                  <Link
                    href={`/research/experiments/${lesson.experimentId}`}
                    className="font-mono text-xs text-(--accent-deep) hover:underline"
                  >
                    {lesson.code}
                  </Link>
                </td>
                <td className="py-1 pr-3">{tally?.scores ?? 0}</td>
                <td className="py-1 pr-3">{tally?.judgements ?? 0}</td>
                <td className="py-1">{tally?.raters ?? 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
