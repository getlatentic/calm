import { type ReactElement, useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { assertNever } from "@/shared/lib/assertNever";

import type { StudyLearnerResult } from "../api/studyResults";

import { useStandIns } from "../hooks/useStudyResults";
import { resolveStandInsView } from "../lib/evidenceViews";
import { importErrorText } from "../lib/importErrors";
import {
  learnerLabel,
  learnerOptions,
  standInRequests,
  studyLearnerLabel,
  studyOptions,
  suggestStandIns,
} from "../lib/standIns";
import { Body, Pair, PairList, Panel, SmallMutedText, UnderlinedLink } from "./EvidenceParts";

type ClassLearner = { answered: boolean; full_name: string; student_id: string };

type Choice = { student?: string; study?: string };

const SELECT = "w-auto min-w-0 max-w-full";

type Row = { student: string; study: string };

/** The pairs of class learner and study learner, the suggested ones until the teacher changes them. */
function useStandInPairing(lessonPeriodId: string, classLearners: ClassLearner[], studyLearners: StudyLearnerResult[]) {
  const standIns = useStandIns(lessonPeriodId);
  const [chosen, setChosen] = useState<Partial<Record<number, Choice>>>({});
  const rows: Row[] = suggestStandIns(classLearners, studyLearners).map((suggested, at) => ({
    student: chosen[at]?.student ?? suggested.studentId,
    study: chosen[at]?.study ?? suggested.studyStudentId,
  }));
  const choose = (at: number, change: Choice) => setChosen((now) => ({ ...now, [at]: { ...now[at], ...change } }));
  const free = classLearners.filter((learner) => !learner.answered);
  return { standIns, rows, choose, free };
}

function StandInsForm({
  pairing,
  studyLearners,
}: {
  pairing: ReturnType<typeof useStandInPairing>;
  studyLearners: StudyLearnerResult[];
}) {
  const { standIns, rows, choose, free } = pairing;
  const learnerChoices = learnerOptions(free);
  const studyChoices = studyOptions(studyLearners);
  const submit = () => standIns.mutate(standInRequests(rows));
  const makeLabel = standIns.isPending ? "Making their results…" : "Make their notes";
  return (
    <Panel>
      <Body>
        Make a learner&apos;s own revision note from a study learner&apos;s marks. The learner takes those results as
        theirs.
      </Body>
      <PairList>
        {rows.map((row, at) => (
          <Pair key={at}>
            <OptionSelect
              aria-label={learnerLabel(at)}
              className={SELECT}
              options={learnerChoices}
              value={row.student}
              onValueChange={(value) => choose(at, { student: value })}
            />
            <SmallMutedText>takes the marks of</SmallMutedText>
            <OptionSelect
              aria-label={studyLearnerLabel(at)}
              className={SELECT}
              options={studyChoices}
              value={row.study}
              onValueChange={(value) => choose(at, { study: value })}
            />
          </Pair>
        ))}
      </PairList>
      <div>
        <Button disabled={standIns.isPending} size="sm" onClick={submit}>
          {makeLabel}
        </Button>
      </div>
      {standIns.isError && <ErrorMessage alert>{importErrorText(standIns.error.message)}</ErrorMessage>}
    </Panel>
  );
}

/**
 * Class learners who have not answered take the marks of study learners, so their own notes can
 * be made from them. A suggestion is filled in: a strength, a middle and a gap.
 */
export function StandInsPanel({
  lessonPeriodId,
  classLearners,
  studyLearners,
}: {
  classLearners: ClassLearner[];
  lessonPeriodId: string;
  studyLearners: StudyLearnerResult[];
}): null | ReactElement {
  const pairing = useStandInPairing(lessonPeriodId, classLearners, studyLearners);
  const view = resolveStandInsView({
    rowCount: pairing.rows.length,
    made: pairing.standIns.isSuccess ? pairing.standIns.data.made : undefined,
  });

  switch (view.kind) {
    case "form":
      return <StandInsForm pairing={pairing} studyLearners={studyLearners} />;
    case "hidden":
      return null;
    case "made":
      return (
        <Body>
          Notes are being made for {view.count} learners.{" "}
          <UnderlinedLink href="/app/pack-reviews">Review them</UnderlinedLink>
        </Body>
      );
    default:
      return assertNever(view);
  }
}
