import { useState, type ReactElement } from "react";

import type { ClassLearner } from "@/features/learners/types";

import { useLessonHome } from "@/features/lesson-home/hooks/useLessonHome";
import { waitingOn } from "@/features/lesson-home/lib/lessonHome";
import { buttonVariants } from "@/shared/components/ui/button";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { RightPanel, type NeedsItem } from "@/shared/components/workspace/RightPanel";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";
import { Link } from "@/shared/router";
import { assertNever } from "@/shared/lib/assertNever";

import {
  AgentHint,
  Chevron,
  EvidenceHeader,
  EvidenceLayout,
  LinkRow,
  Muted,
  RowDetail,
  RowList,
  RowStatus,
  RowText,
  RowTitle,
} from "../components/EvidenceParts";
import { FilterButtons } from "../components/FilterButtons";
import { StudyResultsSection } from "../components/StudyResultsSection";
import { useLessonEvidence } from "../hooks/useLessonEvidence";
import { resolveEvidenceRows, type EvidenceRowsView } from "../lib/evidenceViews";
import { answeredLearners, evidenceCounts, evidenceRowFacts, filterEvidence, type EvidenceFilter } from "../lib/evidence";

const AGENT_HINT = "Each material has its own chat with the agent. Open a material to talk to it.";

function EvidenceRow({ learner, lessonPeriodId }: { learner: ClassLearner; lessonPeriodId: string }) {
  const facts = evidenceRowFacts(learner, lessonPeriodId);
  return (
    <LinkRow href={facts.href}>
      <RowText>
        <RowTitle>{learner.full_name}</RowTitle>
        {facts.scored && <RowDetail>Scored {facts.scored}</RowDetail>}
      </RowText>
      <RowStatus>{facts.status}</RowStatus>
      <Chevron />
    </LinkRow>
  );
}

function EvidenceRows({ view, lessonPeriodId }: { view: EvidenceRowsView<ClassLearner>; lessonPeriodId: string }): ReactElement | null {
  switch (view.kind) {
    case "waiting":
      return null;
    case "nobody":
      return <Muted>Nobody to show for this filter.</Muted>;
    case "rows":
      return (
        <RowList>
          {view.learners.map((learner) => (
            <EvidenceRow key={learner.student_id} learner={learner} lessonPeriodId={lessonPeriodId} />
          ))}
        </RowList>
      );
    default:
      return assertNever(view);
  }
}

/** How the class answered one lesson's class test: each learner's score and band. */
export function LessonEvidencePage({ lessonPeriodId }: { lessonPeriodId: string }) {
  const [filter, setFilter] = useState<EvidenceFilter>("all");
  const evidence = useLessonEvidence(lessonPeriodId);
  const home = useLessonHome(lessonPeriodId);
  const shown = filterEvidence(evidence.learners, filter);
  const lessonTitle = home.lesson?.title ?? "";
  const planApproved = Boolean(home.planVersionId);
  const classLearners = answeredLearners(evidence.learners);

  const needs: NeedsItem[] = waitingOn(home.rows.learners).map((row) => ({
    id: row.key,
    title: row.title,
    detail: row.detail,
    actions: row.action ? (
      <Link href={row.action.href} className={buttonVariants({ variant: "secondary", size: "sm" })}>
        {row.action.label}
      </Link>
    ) : undefined,
  }));

  return (
    <WorkspacePage panel={<RightPanel needs={needs} agent={<AgentHint>{AGENT_HINT}</AgentHint>} />}>
      <EvidenceLayout>
        <EvidenceHeader title="Class test evidence" subtitle={lessonTitle} />

        <StudyResultsSection
          lessonPeriodId={lessonPeriodId}
          planApproved={planApproved}
          lesson={home.lesson}
          classLearners={classLearners}
        />

        <FilterButtons
          selected={filter}
          counts={evidenceCounts(evidence.learners)}
          onSelect={setFilter}
        />

        {evidence.isError && <ErrorMessage>Couldn&apos;t load the evidence.</ErrorMessage>}
        {evidence.isLoading && <ContentSkeleton label="Loading" />}
        <EvidenceRows view={resolveEvidenceRows({ shown, isLoading: evidence.isLoading })} lessonPeriodId={lessonPeriodId} />
      </EvidenceLayout>
    </WorkspacePage>
  );
}
