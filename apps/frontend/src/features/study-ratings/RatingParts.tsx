import {
  ComparativeJudgement,
  CriterionScore,
  InstrumentCriterion,
  RatingDocument,
  StudyInstrument,
} from "./types";

type Rated = { rater: string; criterion_id: string };

/** Rows grouped by rater, each in the instrument's order of criteria, as the sheet set them. */
function byRater<T extends Rated>(rows: T[], criteria: InstrumentCriterion[]): [string, T[]][] {
  const order = (row: T) => criteria.findIndex((criterion) => criterion.id === row.criterion_id);
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(row.rater, [...(groups.get(row.rater) ?? []), row]);
  return [...groups.entries()].map(([rater, group]) => [
    rater,
    [...group].sort((a, b) => order(a) - order(b)),
  ]);
}

function CriterionName({ id, criteria }: { id: string; criteria: InstrumentCriterion[] }) {
  const found = criteria.find((criterion) => criterion.id === id);
  return <span title={found?.question}>{found?.name ?? id}</span>;
}

/** Every rater's scores for one objective, criterion by criterion, with their comments. */
export function ObjectiveScores({
  scores,
  criteria,
}: {
  scores: CriterionScore[];
  criteria: InstrumentCriterion[];
}) {
  if (scores.length === 0) return <p className="text-sm text-(--muted)">No scores for this objective.</p>;
  return (
    <div className="space-y-3">
      {byRater(scores, criteria).map(([rater, rows]) => (
        <table key={rater} className="w-full text-left text-sm">
          <caption className="pb-1 text-left text-xs font-semibold text-(--ink)">
            {rater} · {rows[0].packet}
          </caption>
          <tbody>
            {rows.map((row) => (
              <tr key={row.criterion_id} className="border-t border-(--line) align-top">
                <td className="w-2/5 py-1 pr-3">
                  <CriterionName id={row.criterion_id} criteria={criteria} />
                </td>
                <td className="py-1 pr-3 font-semibold whitespace-nowrap">{row.score} / 5</td>
                <td className="py-1 text-(--ink-2)">{row.comment ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}

/** Every rater's comparison for one objective, criterion by criterion, unblinded. */
export function ObjectiveJudgements({
  judgements,
  criteria,
  noteLabel,
}: {
  judgements: ComparativeJudgement[];
  criteria: InstrumentCriterion[];
  noteLabel: string;
}) {
  if (judgements.length === 0) {
    return <p className="text-sm text-(--muted)">No comparison was recorded for this objective.</p>;
  }
  return (
    <div className="space-y-3">
      {byRater(judgements, criteria).map(([rater, rows]) => (
        <table key={rater} className="w-full text-left text-sm">
          <caption className="pb-1 text-left text-xs font-semibold text-(--ink)">
            {rater} · {rows[0].packet} · {noteLabel} was shown as {rows[0].shown_as}
          </caption>
          <tbody>
            {rows.map((row) => (
              <tr key={row.criterion_id} className="border-t border-(--line) align-top">
                <td className="w-2/5 py-1 pr-3">
                  <CriterionName id={row.criterion_id} criteria={criteria} />
                </td>
                <td className="py-1 pr-3">{row.choice}</td>
                <td className="py-1 pr-3 font-semibold">{row.favoured_condition ?? "neither"}</td>
                <td className="py-1 text-(--ink-2)">{row.comment ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}

function answered(document: RatingDocument): string {
  if (document.state === "untouched") return "returned with nothing answered";
  if (document.state === "partial") {
    return `${document.rows_unanswered} of ${document.marks + document.rows_unanswered} left unanswered`;
  }
  return "every row answered";
}

/** Each rater's returned set: how much came back answered, when, and the closing comment. */
export function RaterSets({
  documents,
  noteLabel,
}: {
  documents: RatingDocument[];
  noteLabel: string;
}) {
  if (documents.length === 0) return <p className="text-sm text-(--muted)">No rater was given this note.</p>;
  return (
    <ul className="space-y-2 text-sm">
      {documents.map((document) => (
        <li key={document.packet} className="space-y-1">
          <p className="text-(--ink)">
            <span className="font-semibold">{document.rater_name}</span> · {document.packet}
            {document.shown_as ? ` · ${noteLabel} shown as ${document.shown_as}` : ""} ·{" "}
            {answered(document)} ·{" "}
            {document.date_completed ? `completed ${document.date_completed}` : "no completion date"}
          </p>
          {document.closing_comment ? (
            <p className="rounded-md bg-(--sunken) p-2 text-(--ink-2)">
              <span className="text-xs font-semibold uppercase tracking-wide text-(--muted)">
                Closing comment ·{" "}
              </span>
              {document.closing_comment}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** The criteria as the raters read them: each question, and what every point on its scale means. */
export function InstrumentDetails({
  criteria,
  instrument,
  comparative,
}: {
  criteria: InstrumentCriterion[];
  instrument: StudyInstrument;
  comparative: boolean;
}) {
  return (
    <details className="text-sm text-(--ink-2)">
      <summary className="cursor-pointer text-(--accent-deep)">
        The criteria as the raters read them
      </summary>
      <div className="mt-2 space-y-3">
        <p className="text-xs text-(--muted)">
          {comparative
            ? `Each criterion was marked once on: ${instrument.comparison.join(" · ")}.`
            : `Each criterion was scored 1 to 5: ${instrument.scale
                .map(([score, meaning]) => `${score} — ${meaning}`)
                .join("; ")}.`}
        </p>
        {criteria.map((criterion, index) => (
          <div key={criterion.id} className="space-y-1">
            <p className="font-semibold text-(--ink)">
              {index + 1}. {criterion.name}
            </p>
            <p>{criterion.question}</p>
            {comparative ? (
              criterion.better ? <p className="text-xs">Better means: {criterion.better}</p> : null
            ) : (
              <ol className="list-decimal pl-5 text-xs">
                {criterion.descriptors.map((descriptor) => (
                  <li key={descriptor}>{descriptor}</li>
                ))}
              </ol>
            )}
            {criterion.notes.map((note) => (
              <p key={note} className="text-xs text-(--muted)">
                {note}
              </p>
            ))}
          </div>
        ))}
      </div>
    </details>
  );
}
