import { Card } from "@/shared/components/ui/Card";

import {
  ComparativeJudgement,
  CriterionScore,
  InstrumentCriterion,
  RatingDocument,
  StudyInstrument,
} from "./types";
import { useStudyInstrument, useStudyRatings } from "./useStudyRatings";

type Rated = { rater: string; objective_index: number; criterion_id: string };

/** Each rater's rows in the order their document set them out: objective, then criterion. */
function byRater<T extends Rated>(rows: T[], criteria: InstrumentCriterion[]): [string, T[]][] {
  const order = (row: T) => criteria.findIndex((criterion) => criterion.id === row.criterion_id);
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(row.rater, [...(groups.get(row.rater) ?? []), row]);
  return [...groups.entries()].map(([rater, group]) => [
    rater,
    [...group].sort((a, b) => a.objective_index - b.objective_index || order(a) - order(b)),
  ]);
}

function CriterionName({ id, criteria }: { id: string; criteria: InstrumentCriterion[] }) {
  const found = criteria.find((criterion) => criterion.id === id);
  return <span title={found?.question}>{found?.name ?? id}</span>;
}

function Objective({ index, text }: { index: number; text: string | null }) {
  return (
    <>
      <span className="font-semibold">{index}</span>
      {text ? <span className="text-(--ink-2)"> · {text}</span> : null}
    </>
  );
}

function answered(document: RatingDocument): string {
  if (document.state === "untouched") return "Returned with nothing answered";
  if (document.state === "partial") {
    return `${document.rows_unanswered} of ${document.marks + document.rows_unanswered} left unanswered`;
  }
  return "Every row answered";
}

/** What the rater wrote on the document beyond the scores: when, and their closing comment. */
function DocumentLine({ document }: { document: RatingDocument | undefined }) {
  if (!document) return null;
  return (
    <div className="space-y-1 text-sm">
      <p className="text-xs text-(--muted)">
        {document.rater_name} · {answered(document)} ·{" "}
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
    </div>
  );
}

function Scores({
  scores,
  documents,
  criteria,
}: {
  scores: CriterionScore[];
  documents: RatingDocument[];
  criteria: InstrumentCriterion[];
}) {
  return (
    <div className="space-y-4">
      {byRater(scores, criteria).map(([rater, rows]) => (
        <div key={rater} className="space-y-1">
          <p className="text-sm font-semibold text-(--ink)">
            {rater} · {rows[0].packet}
          </p>
          <DocumentLine document={documents.find((document) => document.rater === rater)} />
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
                  <td className="py-1 pr-3">
                    <Objective index={row.objective_index} text={row.objective_text} />
                  </td>
                  <td className="py-1 pr-3">
                    <CriterionName id={row.criterion_id} criteria={criteria} />
                  </td>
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
  documents,
  criteria,
  noteLabel,
}: {
  judgements: ComparativeJudgement[];
  documents: RatingDocument[];
  criteria: InstrumentCriterion[];
  noteLabel: string;
}) {
  return (
    <div className="space-y-4">
      {byRater(judgements, criteria).map(([rater, rows]) => (
        <div key={rater} className="space-y-1">
          <p className="text-sm font-semibold text-(--ink)">
            {rater} · {rows[0].packet} · {noteLabel} was shown as {rows[0].shown_as}
          </p>
          <DocumentLine document={documents.find((document) => document.rater === rater)} />
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-(--muted)">
              <tr>
                <th className="py-1 pr-3" title="Numbered among the objectives the set compared">
                  Compared objective
                </th>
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
                  <td className="py-1 pr-3">
                    <Objective index={row.objective_index} text={row.objective_text} />
                  </td>
                  <td className="py-1 pr-3">
                    <CriterionName id={row.criterion_id} criteria={criteria} />
                  </td>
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

/** The criteria as the raters read them: each question, and what every point on its scale means. */
function Instrument({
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

/** What the study's raters recorded about one revision note, read only. */
export function StudyRatingsPanel({
  noteId,
  noteLabel = "this note",
}: {
  noteId: string;
  noteLabel?: string;
}) {
  const ratings = useStudyRatings(noteId);
  const instrument = useStudyInstrument();
  if (ratings.isLoading || instrument.isLoading) {
    return <p className="text-sm text-(--muted)">Loading the study&apos;s ratings…</p>;
  }
  if (ratings.isError || !ratings.data || instrument.isError || !instrument.data) {
    return <p className="text-sm text-(--danger-ink)">Couldn&apos;t load the study&apos;s ratings.</p>;
  }
  const { scores, judgements, documents } = ratings.data;
  const comparative = judgements.length > 0 || documents.some((document) => document.shown_as);
  const rated = new Set([...scores, ...judgements].map((row) => row.rater));
  const blank = documents.filter((document) => !rated.has(document.rater));
  const criteria = comparative ? instrument.data.part_2 : instrument.data.part_1;
  return (
    <Card padding="lg" className="space-y-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
          The study&apos;s ratings · read only
        </p>
        <p className="text-sm text-(--muted)">
          {documents.length === 0
            ? "No rater was given this note."
            : "As the raters recorded them on the rating documents."}
        </p>
      </div>
      {scores.length > 0 || comparative ? (
        <Instrument criteria={criteria} instrument={instrument.data} comparative={comparative} />
      ) : null}
      {scores.length > 0 ? (
        <Scores scores={scores} documents={documents} criteria={criteria} />
      ) : null}
      {blank.map((document) => (
        <div key={document.packet} className="space-y-1">
          <p className="text-sm font-semibold text-(--ink)">
            {document.rater} · {document.packet}
            {document.shown_as ? ` · ${noteLabel} was shown as ${document.shown_as}` : ""}
          </p>
          <DocumentLine document={document} />
        </div>
      ))}
      {judgements.length > 0 ? (
        <Judgements
          judgements={judgements}
          documents={documents}
          criteria={criteria}
          noteLabel={noteLabel}
        />
      ) : null}
    </Card>
  );
}
