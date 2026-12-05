import { type ReactElement, useState } from "react";

import type { ClassLearner } from "@/features/learners/types";

import { useLessonHome } from "@/features/lesson-home/hooks/useLessonHome";
import { waitingOn } from "@/features/lesson-home/lib/lessonHome";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { buttonVariants } from "@/shared/components/ui/button";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { type NeedsItem, RightPanel } from "@/shared/components/workspace/RightPanel";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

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
import {
  answeredLearners,
  evidenceCounts,
  type EvidenceFilter,
  evidenceRowFacts,
  filterEvidence,
} from "../lib/evidence";
import { type EvidenceRowsView, resolveEvidenceRows } from "../lib/evidenceViews";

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

function EvidenceRows({
  view,
  lessonPeriodId,
}: {
  lessonPeriodId: string;
  view: EvidenceRowsView<ClassLearner>;
}): null | ReactElement {
  switch (view.kind) {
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
    case "waiting":
      return null;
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
      <Link className={buttonVariants({ variant: "secondary", size: "sm" })} href={row.action.href}>
        {row.action.label}
      </Link>
    ) : undefined,
  }));

  return (
    <WorkspacePage panel={<RightPanel agent={<AgentHint>{AGENT_HINT}</AgentHint>} needs={needs} />}>
      <EvidenceLayout>
        <EvidenceHeader subtitle={lessonTitle} title="Class test evidence" />

        <StudyResultsSection
          classLearners={classLearners}
          lesson={home.lesson}
          lessonPeriodId={lessonPeriodId}
          planApproved={planApproved}
        />

        <FilterButtons counts={evidenceCounts(evidence.learners)} selected={filter} onSelect={setFilter} />

        {evidence.isError && <ErrorMessage>Couldn&apos;t load the evidence.</ErrorMessage>}
        {evidence.isLoading && <ContentSkeleton label="Loading" />}
        <EvidenceRows
          lessonPeriodId={lessonPeriodId}
          view={resolveEvidenceRows({ shown, isLoading: evidence.isLoading })}
        />
      </EvidenceLayout>
    </WorkspacePage>
  );
}
