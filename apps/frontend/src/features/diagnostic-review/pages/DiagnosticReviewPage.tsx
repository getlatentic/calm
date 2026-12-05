import { Button, buttonVariants } from "@/shared/components/ui/button";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Link } from "@/shared/router";

import { ChatColumn, DiagnosticColumns, DiagnosticHeader, DiagnosticPage, FailureNote, ItemsColumn, LoadFailure } from "../components/DiagnosticPageParts";
import { DiagnosticItemList } from "../components/DiagnosticItemList";
import { DiagnosticRevisionChatPanel } from "../components/DiagnosticRevisionChatPanel";
import { useDiagnosticReview, type DiagnosticReviewState } from "../hooks/useDiagnosticReview";
import { useReviewedPlan } from "../hooks/useReviewedPlan";
import { reviewPageView, type ReviewPageView } from "../lib/reviewPageView";

function ReviewActions({ review, view }: { review: DiagnosticReviewState; view: ReviewPageView }) {
  return (
    <>
      {review.generateFailed && <FailureNote>Couldn&apos;t write the items — try again.</FailureNote>}
      <Link href="/app/lesson-preview" className={buttonVariants({ variant: "ghost" })}>
        Back to lessons
      </Link>
      <Button
        variant="secondary"
        onClick={() => review.generate()}
        isLoading={review.isGenerating}
        disabled={view.generateDisabled}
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
        kicker="Review assessment"
        title="Exit assessment (MCQ diagnostic)"
        subtitle={view.subtitle}
        actions={<ReviewActions review={review} view={view} />}
      />

      {review.isError && <LoadFailure>Couldn&apos;t load the diagnostic.</LoadFailure>}

      <DiagnosticColumns>
        <ItemsColumn>
          {isLoading && <ContentSkeleton label="Loading diagnostic" />}
          {view.showItems && <DiagnosticItemList items={items} planVersionId={planVersionId} />}
        </ItemsColumn>
        <ChatColumn>
          <DiagnosticRevisionChatPanel
            turns={turns}
            onSubmit={(instruction, onSent) => review.submit({ instruction }, { onSuccess: onSent })}
            isSubmitting={review.isSubmitting}
            hasError={review.submitFailed}
            canSubmit={view.chatCanSubmit}
          />
        </ChatColumn>
      </DiagnosticColumns>
    </DiagnosticPage>
  );
}
