import type { ReactElement } from "react";

import { ContentConversation } from "@/features/content-chat/ContentChat";
import { MissingPackPanel } from "@/features/pack-review/components/MissingPackPanel";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button } from "@/shared/components/ui/button";
import { Status } from "@/shared/components/ui/StatusMark";
import { MutedText } from "@/shared/components/ui/Text";
import { type NeedsItem, RightPanel } from "@/shared/components/workspace/RightPanel";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";
import { assertNever } from "@/shared/lib/assertNever";

import type { ContentItem } from "../types";

import { decisionOf, Rejection } from "../components/ContentDecision";
import { ContentHistory } from "../components/ContentHistory";
import { ContentView } from "../components/ContentView";
import { DownloadFileButton } from "../components/DownloadFileButton";
import { ReviewEvidence } from "../components/ReviewEvidence";
import { useContent } from "../hooks/useContent";
import { type ReviewedContentState, useReviewedContent } from "../hooks/useReviewedContent";
import { provenanceLine, reviewFlags, reviewPageView, reviewTitle } from "../reviewPageView";
import { AgentNote, PlanBeside } from "./ReviewAside";
import {
  BackButton,
  ComparePanes,
  ContentArea,
  ContentColumn,
  HeaderActions,
  PageNotice,
  Provenance,
  ReviewHeader,
  ReviewHeading,
  ReviewLayout,
  ReviewTitle,
} from "./ReviewPageParts";

function ReviewedBody({
  item,
  comparing,
  section,
  onSectionChange,
}: {
  comparing: boolean;
  item: ContentItem;
  onSectionChange: (index: number) => void;
  section: number;
}) {
  if (!comparing) {
    return <ContentView item={item} section={section} onSectionChange={onSectionChange} />;
  }
  return (
    <ComparePanes>
      <PlanBeside planVersionId={item.plan_version_id} />
      <ContentColumn>
        <ContentView item={item} section={section} onSectionChange={onSectionChange} />
      </ContentColumn>
    </ComparePanes>
  );
}

function ReviewedHeader({
  item,
  review,
  canCompare,
}: {
  canCompare: boolean;
  item: ContentItem;
  review: ReviewedContentState;
}) {
  const showVersion = item.version > 1;
  const compareLabel = review.comparing ? "Hide lesson plan" : "Compare with lesson plan";
  return (
    <ReviewHeader>
      <ReviewHeading>
        <BackButton onBack={review.goBack} />
        <ReviewTitle>{reviewTitle(item, review.label, review.learnerName)}</ReviewTitle>
        {showVersion && <MutedText size="xs">Version {item.version}</MutedText>}
      </ReviewHeading>
      <HeaderActions>
        {canCompare && (
          <Button size="sm" variant="secondary" onClick={review.toggleComparing}>
            {compareLabel}
          </Button>
        )}
        {item.has_file && <DownloadFileButton contentId={item.id} />}
      </HeaderActions>
    </ReviewHeader>
  );
}

function ReviewedPanel({ item, decision }: { decision: NeedsItem | null; item: ContentItem }) {
  const needs = decision ? [decision] : [];
  const defaultTab = decision ? "needs" : "agent";
  return (
    <RightPanel
      key={item.review_status}
      agent={
        <AgentNote item={item}>
          <ContentConversation open contentId={item.id} highlight={null} onSent={() => undefined} />
        </AgentNote>
      }
      defaultTab={defaultTab}
      needs={needs}
    />
  );
}

function ReviewedContent({ item }: { item: ContentItem }) {
  const review = useReviewedContent(item);
  const { section, setSection, comparing } = review;
  const { approved, canWithdraw, canCompare, showMissingPack } = reviewFlags(item);
  const decision = decisionOf(item, review.label.toLowerCase(), review.grounding);
  return (
    <WorkspacePage panel={<ReviewedPanel decision={decision} item={item} />}>
      <ReviewLayout>
        <ReviewedHeader canCompare={canCompare} item={item} review={review} />

        <ContentArea>
          <ReviewedBody comparing={comparing} item={item} section={section} onSectionChange={setSection} />
        </ContentArea>

        {approved && <Status kind="complete">Approved</Status>}
        <Provenance>{provenanceLine(item, review.grounding)}</Provenance>
        {showMissingPack && <MissingPackPanel planVersionId={item.plan_version_id} />}
        {item.review && <ReviewEvidence item={item} section={section} />}
        {canWithdraw && <Rejection item={item} />}
        <ContentHistory contentId={item.id} />
      </ReviewLayout>
    </WorkspacePage>
  );
}

/** Any content, read in one place, with the decision and the agent beside it. */
export function ContentReviewPage({ contentId }: { contentId: string }): ReactElement {
  const view = reviewPageView(useContent(contentId));
  switch (view.kind) {
    case "loading":
      return <ContentSkeleton className="px-8 py-6" label="Loading" />;
    case "notFound":
      return <PageNotice>This material was not found.</PageNotice>;
    case "ready":
      return <ReviewedContent item={view.item} />;
    default:
      return assertNever(view);
  }
}
