import { InvestigationExperimentsTable } from "@/features/experiments/components/InvestigationExperimentsTable";
import { ProvenanceSection } from "@/features/experiments/components/ProvenanceSection";
import type { InvestigationDetail } from "@/features/experiments/lib/experiments";
import { StudyWideResults } from "@/features/study-ratings/StudyWideResults";
import type { StudyRatingsTally } from "@/features/study-ratings/types";

import { LessonRecord } from "./useLessonRecord";

/** The study at a glance: its lessons, with what was rated in each. */
export function StudyStep({
  investigation,
  tallies,
}: {
  investigation: InvestigationDetail;
  tallies: StudyRatingsTally[];
}) {
  return (
    <InvestigationExperimentsTable experiments={investigation.experiments} tallies={tallies} />
  );
}

/** The study's ratings across all its lessons, each objective a data point. */
export function ResultsStep({ investigationId }: { investigationId: string }) {
  return (
    <div className="space-y-10">
      <StudyWideResults investigationId={investigationId} />
    </div>
  );
}

/** What the study did not cover, read from its record rather than asserted. */
function limitsOf(
  investigation: InvestigationDetail,
  tallies: StudyRatingsTally[],
  record: LessonRecord,
): string[] {
  const lessons = investigation.experiments.length;
  const compared = tallies.filter((tally) => tally.judgements > 0).length;
  const schools = new Set(investigation.experiments.map((experiment) => experiment.school_name));
  const classes = new Set(investigation.experiments.map((experiment) => experiment.class_name));
  const limits = [
    `Part 2 compared learners in ${compared} of ${lessons} lessons, those with marked class work.`,
    `${schools.size === 1 ? "One school" : `${schools.size} schools`}, ${
      classes.size === 1 ? "one class" : `${classes.size} classes`
    }.`,
  ];
  if (record.conditions.length > 0 && !record.conditions.includes("C4")) {
    limits.unshift("C4, the teacher-reviewed class note, was not run.");
  }
  return limits;
}

/** Where the study came from, and what it did not cover. */
export function ProvenanceStep({
  investigation,
  tallies,
  record,
}: {
  investigation: InvestigationDetail;
  tallies: StudyRatingsTally[];
  record: LessonRecord;
}) {
  return (
    <div className="space-y-8">
      {record.experiment ? (
        <ProvenanceSection experimentId={record.experiment.experiment_id} />
      ) : null}
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-(--ink)">Limits</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-(--ink-2)">
          {limitsOf(investigation, tallies, record).map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
