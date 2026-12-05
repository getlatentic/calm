import { useState, type ReactElement } from "react";

import { BAND_LABEL } from "@/features/learners/lib/bands";
import { Button } from "@/shared/components/ui/button";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { Collapsible, CollapsibleContent } from "@/shared/components/ui/collapsible";
import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { assertNever } from "@/shared/lib/assertNever";

import type { StudyLearnerResult, StudySource } from "../api/studyResults";
import {
  useImportStudyResults,
  useStudyResults,
  useStudySources,
} from "../hooks/useStudyResults";
import { importErrorText } from "../lib/importErrors";
import { learnerCount, misconceptionSuffix, sourceOptions } from "../lib/studyResultText";
import { resolveImportChoice, resolveStudyResultsView, type ImportChoiceView } from "../lib/evidenceViews";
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
          Marked {learner.correct} of {learner.out_of} · teacher&apos;s total{" "}
          {learner.teacher_total}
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
  sources: StudySource[];
  selected: string;
  busy: boolean;
  onSelect: (planVersionId: string) => void;
  onImport: () => void;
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
      <OptionSelect id="study-source" options={options} value={value} onValueChange={onSelect} className="w-auto min-w-0 max-w-full" />
      <Button size="sm" disabled={cannotImport} onClick={onImport}>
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
  choice: ImportChoiceView;
  selected: string;
  busy: boolean;
  onSelect: (planVersionId: string) => void;
  onImport: () => void;
}): ReactElement | null {
  switch (choice.kind) {
    case "sources":
      return <SourcePicker sources={choice.sources} selected={selected} busy={busy} onSelect={onSelect} onImport={onImport} />;
    case "waiting":
      return null;
    case "noneFit":
      return (
        <Muted>
          No lesson of the evaluation has the objectives of this lesson&apos;s plan. Reuse the plan
          of one of them first.
        </Muted>
      );
    default:
      return assertNever(choice);
  }
}

function ImportPanel({
  lessonPeriodId,
  lesson,
}: {
  lessonPeriodId: string;
  lesson: { title: string; week: number } | null;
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
        Bring in the marks from the evaluation&apos;s classwork. Each learner is
        placed from how they did on this lesson&apos;s objectives. Only a lesson
        whose objectives this plan has is offered.
      </Body>
      {sources.isError && <ErrorMessage>Couldn&apos;t load the evaluation&apos;s lessons.</ErrorMessage>}
      <ImportChoice
        choice={choice}
        selected={selected}
        busy={importResults.isPending}
        onSelect={setChosen}
        onImport={() => importResults.mutate(selected)}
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
  lessonPeriodId: string;
  learners: StudyLearnerResult[];
  classLearners: { student_id: string; full_name: string; answered: boolean }[];
}) {
  const [marksOpen, setMarksOpen] = useState(false);
  return (
    <>
      <Collapsible open={marksOpen} onOpenChange={setMarksOpen} className="border border-border bg-card">
        <MarksToggle
          summary={`Imported from the evaluation · ${learnerCount(learners.length)}`}
          open={marksOpen}
        />
        <CollapsibleContent>
          <MarksList>
            {learners.map((learner) => (
              <ResultRow key={learner.student_id} learner={learner} />
            ))}
          </MarksList>
        </CollapsibleContent>
      </Collapsible>
      <StandInsPanel lessonPeriodId={lessonPeriodId} classLearners={classLearners} studyLearners={learners} />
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
  lessonPeriodId: string;
  planApproved: boolean;
  /** The lesson the marks are imported onto, named so the right evaluation lesson can be chosen. */
  lesson?: { title: string; week: number } | null;
  classLearners: { student_id: string; full_name: string; answered: boolean }[];
}): ReactElement | null {
  const results = useStudyResults(lessonPeriodId);
  const view = resolveStudyResultsView({ isLoading: results.isLoading, results: results.data, planApproved });

  switch (view.kind) {
    case "hidden":
      return null;
    case "imported":
      return (
        <BlockSection label="Class results from the evaluation">
          <SectionHeading>Class results from the evaluation</SectionHeading>
          <ImportedMarks
            lessonPeriodId={lessonPeriodId}
            learners={view.results.learners}
            classLearners={classLearners}
          />
        </BlockSection>
      );
    case "import":
      return (
        <BlockSection label="Class results from the evaluation">
          <SectionHeading>Class results from the evaluation</SectionHeading>
          <ImportPanel lessonPeriodId={lessonPeriodId} lesson={lesson} />
        </BlockSection>
      );
    default:
      return assertNever(view);
  }
}
