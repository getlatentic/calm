import { Link } from "@/shared/router";

import { BAND_LABEL, STANDING_LABEL } from "../lib/bands";
import { lessonHref, recentTests, scoreText, trendSentence } from "../lib/learnerResults";
import { LearnerResults } from "../types";

const OVERLINE = "text-[11px] font-semibold uppercase tracking-[0.12em] text-(--faint)";

function LessonLink({ title, periodId }: { title: string; periodId: string }) {
  return (
    <Link href={lessonHref(periodId)} className="underline underline-offset-2 hover:text-(--accent)">
      {title}
    </Link>
  );
}

/** How a learner is doing: the latest scores, then every objective, the gaps first. */
export function LearnerResultsView({ results }: { results: LearnerResults }) {
  if (results.tests.length === 0) {
    return <p className="text-sm text-(--ink-2)">This learner has not sat a class test for this subject yet.</p>;
  }
  const recent = recentTests(results.tests);
  const trend = trendSentence(recent);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className={OVERLINE}>Recent scores</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {recent.map((test) => (
            <div key={test.lesson_period_id} className="flex flex-col gap-1 border border-(--line) bg-(--surface) p-4">
              <span className="text-sm">
                <LessonLink title={test.lesson_title} periodId={test.lesson_period_id} />
              </span>
              <span className="text-base font-semibold text-(--ink)">{scoreText(test.correct, test.out_of)}</span>
              <span className="text-xs text-(--ink-2)">{BAND_LABEL[test.band]}</span>
            </div>
          ))}
        </div>
        {trend ? <p className="text-xs text-(--ink-2)">{trend}</p> : null}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className={OVERLINE}>By objective</h2>
        <table className="w-full border border-(--line) bg-(--surface) text-left text-sm">
          <thead className="bg-(--sunken) text-[11px] uppercase tracking-[0.12em] text-(--faint)">
            <tr>
              <th className="px-4 py-2 font-semibold">Objective</th>
              <th className="px-4 py-2 font-semibold">Standing</th>
              <th className="px-4 py-2 font-semibold">Correct</th>
              <th className="px-4 py-2 font-semibold">Lesson</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--line)">
            {results.objectives.map((objective, index) => (
              <tr key={`${objective.lesson_period_id}-${index}`}>
                <td className="px-4 py-3 font-semibold text-(--ink)">{objective.objective_text}</td>
                <td className="px-4 py-3 text-(--ink-2)">{STANDING_LABEL[objective.band]}</td>
                <td className="px-4 py-3 text-(--ink-2)">{scoreText(objective.correct, objective.out_of)}</td>
                <td className="px-4 py-3 text-(--ink-2)">
                  <LessonLink title={objective.lesson_title} periodId={objective.lesson_period_id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
