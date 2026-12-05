import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import { DiagnosticItemList } from "../components/DiagnosticItemList";
import {
  ChatColumn,
  DiagnosticColumns,
  DiagnosticHeader,
  DiagnosticPage,
  FailureNote,
  ItemsColumn,
  LoadFailure,
} from "../components/DiagnosticPageParts";
import { DiagnosticRevisionChatPanel } from "../components/DiagnosticRevisionChatPanel";
import { type DiagnosticReviewState, useDiagnosticReview } from "../hooks/useDiagnosticReview";
import { useReviewedPlan } from "../hooks/useReviewedPlan";
import { reviewPageView, type ReviewPageView } from "../lib/reviewPageView";

function ReviewActions({ review, view }: { review: DiagnosticReviewState; view: ReviewPageView }) {
  return (
    <>
      {review.generateFailed && <FailureNote>Couldn&apos;t write the items — try again.</FailureNote>}
      <Link className={buttonVariants({ variant: "ghost" })} href="/app/lesson-preview">
        Back to lessons
      </Link>
      <Button
        disabled={view.generateDisabled}
        isLoading={review.isGenerating}
        variant="secondary"
        onClick={() => {
          void review.generate();
        }}
      >
        {view.generateLabel}
      </Button>
    </>
  );
}

/**
 * Teacher review screen for a lesson's MCQ diagnostic: see the items (with answer
 * keys + tagged distractors), generate them if the lesson has none, and refine
 * them through human-in-the-loop revision feedback before students take it.
 */
export default function DiagnosticReviewPage({ planVersionId }: { planVersionId: string }) {
  const review = useDiagnosticReview(planVersionId);
  const { items, turns, isLoading, canSubmit } = review;
  const lessonTitle = useReviewedPlan(planVersionId).data?.title;
  const view = reviewPageView({ lessonTitle, itemCount: items.length, planVersionId, canSubmit, isLoading });

  return (
    <DiagnosticPage>
      <DiagnosticHeader
        actions={<ReviewActions review={review} view={view} />}
        kicker="Review assessment"
        subtitle={view.subtitle}
        title="Exit assessment (MCQ diagnostic)"
      />

      {review.isError && <LoadFailure>Couldn&apos;t load the diagnostic.</LoadFailure>}

      <DiagnosticColumns>
        <ItemsColumn>
          {isLoading && <ContentSkeleton label="Loading diagnostic" />}
          {view.showItems && <DiagnosticItemList items={items} planVersionId={planVersionId} />}
        </ItemsColumn>
        <ChatColumn>
          <DiagnosticRevisionChatPanel
            canSubmit={view.chatCanSubmit}
            hasError={review.submitFailed}
            isSubmitting={review.isSubmitting}
            turns={turns}
            onSubmit={(instruction, onSent) => review.submit({ instruction }, { onSuccess: onSent })}
          />
        </ChatColumn>
      </DiagnosticColumns>
    </DiagnosticPage>
  );
}
