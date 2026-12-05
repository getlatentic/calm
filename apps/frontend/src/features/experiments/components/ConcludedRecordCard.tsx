import type { ReactNode } from "react";

import { useStudyRatingsTally } from "@/features/study-ratings/useStudyRatings";
import { LINK } from "@/shared/components/ui/link-style";
import { Link } from "@/shared/router";

import { concludedParts, type Count } from "../lib/concludedParts";
import { concludedRecord } from "../lib/concludedRecord";
import { ExperimentDetail } from "../lib/experiments";
import { Note } from "./ExperimentText";

function Figure({ value, unit }: Count) {
  return (
    <div>
      <p className="text-2xl font-semibold text-foreground">{value}</p>
      <Note>{unit}</Note>
    </div>
  );
}

function RecordLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-6 py-2">{children}</div>;
}

function PartGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-8 sm:grid-cols-2">{children}</div>;
}

function PartLinks({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-x-4 text-sm">{children}</div>;
}

function ResultsLink({ href }: { href: string }) {
  return (
    <Link className={LINK} href={href}>
      Results →
    </Link>
  );
}

/** One part of the record: its notes beside the ratings they received. */
function Part({
  title,
  notes,
  ratings,
  detail,
  children,
}: {
  children?: ReactNode;
  detail: string;
  notes: Count;
  ratings: Count | null;
  title: string;
}) {
  return (
    <div className="space-y-3 border-t border-border pt-4">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <div className="flex gap-10">
        <Figure {...notes} />
        {ratings && <Figure {...ratings} />}
      </div>
      <Note>{detail}</Note>
      {children && <PartLinks>{children}</PartLinks>}
    </div>
  );
}

/**
 * What a concluded experiment holds, read only: its lesson, then each part of the study
 * with its notes beside the ratings they received, each linked to where it is read.
 */
export function ConcludedRecordCard({
  experiment,
  base,
}: {
  base: string;
  experiment: ExperimentDetail;
}) {
  const record = concludedRecord(experiment);
  const tally = useStudyRatingsTally(experiment.plan_version_id ? [experiment.plan_version_id] : [])
    .data?.[0];
  const parts = concludedParts(record, tally);

  return (
    <RecordLayout>
      <Link className={`${LINK} text-sm`} href={`${base}/lesson-plan`}>
        Read the lesson plan and note →
      </Link>
      <PartGrid>
        <Part
          detail={parts.classNotes.detail}
          notes={parts.classNotes.notes}
          ratings={parts.classNotes.ratings}
          title="Class revision notes"
        >
          <Link className={LINK} href={`${base}/h1`}>
            Notes →
          </Link>
          {parts.classNotes.showResults && <ResultsLink href={`${base}/results`} />}
        </Part>
        <Part
          detail={parts.learnerNotes.detail}
          notes={parts.learnerNotes.notes}
          ratings={parts.learnerNotes.ratings}
          title="Learner revision notes"
        >
          {parts.learnerNotes.hasLearners && (
            <>
              <Link className={LINK} href={`${base}/h2`}>
                Compare →
              </Link>
              {parts.learnerNotes.showResults && <ResultsLink href={`${base}/results`} />}
            </>
          )}
        </Part>
      </PartGrid>
    </RecordLayout>
  );
}
