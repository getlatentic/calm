import { type ReactElement, useState } from "react";

import { BAND_LABEL } from "@/features/learners/lib/bands";
import { Button } from "@/shared/components/ui/button";
import { Collapsible, CollapsibleContent } from "@/shared/components/ui/collapsible";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { assertNever } from "@/shared/lib/assertNever";

import type { StudyLearnerResult, StudySource } from "../api/studyResults";

import { useImportStudyResults, useStudyResults, useStudySources } from "../hooks/useStudyResults";
import { type ImportChoiceView, resolveImportChoice, resolveStudyResultsView } from "../lib/evidenceViews";
import { importErrorText } from "../lib/importErrors";
import { learnerCount, misconceptionSuffix, sourceOptions } from "../lib/studyResultText";
import {
  BlockSection,
  Body,
  ControlRow,
  Dim,
  MarksList,
  MarksToggle,
  Muted,
  Panel,
  Row,
  RowDetail,
  RowStatus,
  RowText,
  RowTitle,
  SectionHeading,
  Strong,
} from "./EvidenceParts";
import { StandInsPanel } from "./StandInsPanel";

function ResultRow({ learner }: { learner: StudyLearnerResult }) {
  const codes = misconceptionSuffix(learner);
  return (
    <Row>
      <RowText>
        <RowTitle>{learner.full_name}</RowTitle>
        <RowDetail>
          Marked {learner.correct} of {learner.out_of} · teacher&apos;s total {learner.teacher_total}
          {codes}
        </RowDetail>
      </RowText>
      <RowStatus>{BAND_LABEL[learner.band]}</RowStatus>
    </Row>
  );
}

function SourcePicker({
  sources,
  selected,
  busy,
  onSelect,
  onImport,
}: {
  busy: boolean;
  onImport: () => void;
  onSelect: (planVersionId: string) => void;
  selected: string;
  sources: StudySource[];
}) {
  const options = sourceOptions(sources);
  const value = selected || null;
  const cannotImport = !selected || busy;
  const importLabel = busy ? "Importing…" : "Import class results";
  return (
    <ControlRow>
      <Label className="sr-only" htmlFor="study-source">
        Take the marks from
      </Label>
      <OptionSelect
        className="w-auto max-w-full min-w-0"
        id="study-source"
        options={options}
        value={value}
        onValueChange={onSelect}
      />
      <Button disabled={cannotImport} size="sm" onClick={onImport}>
        {importLabel}
      </Button>
    </ControlRow>
  );
}

function ImportChoice({
  choice,
  selected,
  busy,
  onSelect,
  onImport,
}: {
  busy: boolean;
  choice: ImportChoiceView;
  onImport: () => void;
  onSelect: (planVersionId: string) => void;
  selected: string;
}): null | ReactElement {
  switch (choice.kind) {
    case "noneFit":
      return (
        <Muted>
          No lesson of the evaluation has the objectives of this lesson&apos;s plan. Reuse the plan of one of them
          first.
        </Muted>
      );
    case "sources":
      return (
        <SourcePicker
          busy={busy}
          selected={selected}
          sources={choice.sources}
          onImport={onImport}
          onSelect={onSelect}
        />
      );
    case "waiting":
      return null;
    default:
      return assertNever(choice);
  }
}

function ImportPanel({
  lessonPeriodId,
  lesson,
}: {
  lesson: null | { title: string; week: number };
  lessonPeriodId: string;
}) {
  const sources = useStudySources(lessonPeriodId, true);
  const importResults = useImportStudyResults(lessonPeriodId);
  const [chosen, setChosen] = useState("");
  const choice = resolveImportChoice({ isLoading: sources.isLoading, sources: sources.data });
  const selected = chosen || (choice.kind === "sources" ? choice.sources[0].plan_version_id : "");

  return (
    <Panel>
      {lesson && (
        <Body>
          <Dim>Importing onto this lesson: </Dim>
          <Strong>{lesson.title}</Strong>
          <Dim> · week {lesson.week}</Dim>
        </Body>
      )}
      <Body>
        Bring in the marks from the evaluation&apos;s classwork. Each learner is placed from how they did on this
        lesson&apos;s objectives. Only a lesson whose objectives this plan has is offered.
      </Body>
      {sources.isError && <ErrorMessage>Couldn&apos;t load the evaluation&apos;s lessons.</ErrorMessage>}
      <ImportChoice
        busy={importResults.isPending}
        choice={choice}
        selected={selected}
        onImport={() => importResults.mutate(selected)}
        onSelect={setChosen}
      />
      {importResults.isError && <ErrorMessage alert>{importErrorText(importResults.error.message)}</ErrorMessage>}
    </Panel>
  );
}

function ImportedMarks({
  lessonPeriodId,
  learners,
  classLearners,
}: {
  classLearners: { answered: boolean; full_name: string; student_id: string }[];
  learners: StudyLearnerResult[];
  lessonPeriodId: string;
}) {
  const [marksOpen, setMarksOpen] = useState(false);
  return (
    <>
      <Collapsible className="border border-border bg-card" open={marksOpen} onOpenChange={setMarksOpen}>
        <MarksToggle open={marksOpen} summary={`Imported from the evaluation · ${learnerCount(learners.length)}`} />
        <CollapsibleContent>
          <MarksList>
            {learners.map((learner) => (
              <ResultRow key={learner.student_id} learner={learner} />
            ))}
          </MarksList>
        </CollapsibleContent>
      </Collapsible>
      <StandInsPanel classLearners={classLearners} lessonPeriodId={lessonPeriodId} studyLearners={learners} />
    </>
  );
}

/** The evaluation's marked classwork on this lesson: each learner's band, or the way to bring it in. */
export function StudyResultsSection({
  lessonPeriodId,
  planApproved,
  classLearners,
  lesson = null,
}: {
  classLearners: { answered: boolean; full_name: string; student_id: string }[];
  /** The lesson the marks are imported onto, named so the right evaluation lesson can be chosen. */
  lesson?: null | { title: string; week: number };
  lessonPeriodId: string;
  planApproved: boolean;
}): null | ReactElement {
  const results = useStudyResults(lessonPeriodId);
  const view = resolveStudyResultsView({ isLoading: results.isLoading, results: results.data, planApproved });

  switch (view.kind) {
    case "hidden":
      return null;
    case "import":
      return (
        <BlockSection label="Class results from the evaluation">
          <SectionHeading>Class results from the evaluation</SectionHeading>
          <ImportPanel lesson={lesson} lessonPeriodId={lessonPeriodId} />
        </BlockSection>
      );
    case "imported":
      return (
        <BlockSection label="Class results from the evaluation">
          <SectionHeading>Class results from the evaluation</SectionHeading>
          <ImportedMarks
            classLearners={classLearners}
            learners={view.results.learners}
            lessonPeriodId={lessonPeriodId}
          />
        </BlockSection>
      );
    default:
      return assertNever(view);
  }
}
