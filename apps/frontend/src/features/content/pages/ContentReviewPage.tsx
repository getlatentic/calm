import type { ReactElement } from "react";

import { ContentConversation } from "@/features/content-chat/ContentChat";
import { MissingPackPanel } from "@/features/pack-review/components/MissingPackPanel";
import { assertNever } from "@/shared/lib/assertNever";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button } from "@/shared/components/ui/button";
import { Status } from "@/shared/components/ui/StatusMark";
import { MutedText } from "@/shared/components/ui/Text";
import { RightPanel, type NeedsItem } from "@/shared/components/workspace/RightPanel";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

import { Rejection, decisionOf } from "../components/ContentDecision";
import { ContentHistory } from "../components/ContentHistory";
import { ContentView } from "../components/ContentView";
import { DownloadFileButton } from "../components/DownloadFileButton";
import { ReviewEvidence } from "../components/ReviewEvidence";
import { useContent } from "../hooks/useContent";
import { useReviewedContent, type ReviewedContentState } from "../hooks/useReviewedContent";
import { provenanceLine, reviewFlags, reviewPageView, reviewTitle } from "../reviewPageView";
import type { ContentItem } from "../types";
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
  item: ContentItem;
  comparing: boolean;
  section: number;
  onSectionChange: (index: number) => void;
}) {
  if (!comparing) return <ContentView item={item} section={section} onSectionChange={onSectionChange} />;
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
  item: ContentItem;
  review: ReviewedContentState;
  canCompare: boolean;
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

function ReviewedPanel({ item, decision }: { item: ContentItem; decision: NeedsItem | null }) {
  const needs = decision ? [decision] : [];
  const defaultTab = decision ? "needs" : "agent";
  return (
    <RightPanel
      key={item.review_status}
      defaultTab={defaultTab}
      needs={needs}
      agent={
        <AgentNote item={item}>
          <ContentConversation contentId={item.id} open highlight={null} onSent={() => undefined} />
        </AgentNote>
      }
    />
  );
}

function ReviewedContent({ item }: { item: ContentItem }) {
  const review = useReviewedContent(item);
  const { section, setSection, comparing } = review;
  const { approved, canWithdraw, canCompare, showMissingPack } = reviewFlags(item);
  const decision = decisionOf(item, review.label.toLowerCase(), review.grounding);
  return (
    <WorkspacePage panel={<ReviewedPanel item={item} decision={decision} />}>
      <ReviewLayout>
        <ReviewedHeader item={item} review={review} canCompare={canCompare} />

        <ContentArea>
          <ReviewedBody item={item} comparing={comparing} section={section} onSectionChange={setSection} />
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
      return <ContentSkeleton label="Loading" className="px-8 py-6" />;
    case "notFound":
      return <PageNotice>This material was not found.</PageNotice>;
    case "ready":
      return <ReviewedContent item={view.item} />;
    default:
      return assertNever(view);
  }
}
