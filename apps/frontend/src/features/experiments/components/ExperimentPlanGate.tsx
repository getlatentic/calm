import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Link, useRouter } from "@/shared/router";

import { useAuthorExperimentPlan, useFreezeExperimentPlan } from "../hooks/useExperiments";
import { assertNever } from "../lib/assertNever";
import { resolvePlanGate } from "../lib/teacherGates";
import { Bold, ErrorNote } from "./ExperimentText";
import { GateActions, GateCard, GateText, TextLink } from "./GateCard";

type ExperimentPlanGateProps = {
  /** Set once the plan is frozen (approved) — the freeze that triggers C0–C3. */
  baselineApprovedBy: null | string | undefined;
  experimentId: string;
  /**
   * When true (teacher queue), authoring auto-navigates into the review page so
   *  the teacher can read the draft before freezing. The lab surface uses this
   *  gate without that side-effect — the lab stays in place after authoring.
   */
  navigateToReviewOnAuthor?: boolean;
  /** Null until the teacher authors the experiment's own plan. */
  planVersionId: null | string | undefined;
};

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";

function AuthorPlanCard({
  experimentId,
  author,
  onAuthor,
}: {
  author: ReturnType<typeof useAuthorExperimentPlan>;
  experimentId: string;
  onAuthor: () => void;
}) {
  return (
    <GateCard eyebrow="Lesson plan · awaiting you" eyebrowTone="warning" tone="warning">
      <GateText>
        This lesson has no plan yet. Author the plan with AI, or enter a
        teacher-authored plan by hand — then read it through and accept it.
      </GateText>
      {author.isError && <ErrorNote>{errorMessage(author.error)}</ErrorNote>}
      <GateActions>
        <Button isLoading={author.isPending} onClick={onAuthor}>
          Author the plan
        </Button>
        <TextLink href={`/app/experiment-plans/${experimentId}/manual`}>
          or enter it manually →
        </TextLink>
        <TextLink href={`/app/experiment-plans/${experimentId}/reuse`}>
          or reuse an existing plan →
        </TextLink>
      </GateActions>
    </GateCard>
  );
}

function DraftToReviewCard({ reviewHref }: { reviewHref: string }) {
  return (
    <GateCard eyebrow="Lesson plan · draft" eyebrowTone="primary" tone="accent">
      <GateText>
        The plan is drafted. Read it through and accept it when you&apos;re satisfied.
      </GateText>
      <Link className={buttonVariants()} href={reviewHref}>
        Review the draft →
      </Link>
    </GateCard>
  );
}

function DraftToAcceptCard({ freeze }: { freeze: ReturnType<typeof useFreezeExperimentPlan> }) {
  return (
    <GateCard eyebrow="Lesson plan · draft" eyebrowTone="primary" tone="accent">
      <GateText>
        The plan is drafted. <Bold>Accept it</Bold> when
        you&apos;re satisfied to lock it in.
      </GateText>
      {freeze.isError && <ErrorNote>{errorMessage(freeze.error)}</ErrorNote>}
      <Button isLoading={freeze.isPending} onClick={() => freeze.mutate(null)}>
        Accept the plan
      </Button>
    </GateCard>
  );
}

/**
 * The teacher gate that precedes generation: the assigned teacher authors the
 * experiment's OWN plan (separate from production), then reviews + freezes it
 * — exactly the production authoring + approval, scoped to this experiment.
 *
 * Authoring + freezing used to live as two inline buttons on the same card,
 * with no chance to see the draft in between (the user-flagged Phase A gap).
 * The freeze action now only lives on the dedicated review page; this gate
 * surfaces a "Review the draft" link in the authored state.
 *
 * Once frozen this renders nothing and the generation flow takes over. The
 * author/freeze endpoints are gated server-side to a teacher who owns the
 * class (a manager bypasses).
 */
export function ExperimentPlanGate({
  experimentId,
  planVersionId,
  baselineApprovedBy,
  navigateToReviewOnAuthor = false,
}: ExperimentPlanGateProps) {
  const router = useRouter();
  // Freeze stays available for surfaces that don't go through the review page
  // (e.g. the hypothesis lab). The teacher queue passes navigateToReviewOnAuthor
  // and uses the review-page Freeze button instead.
  const freeze = useFreezeExperimentPlan(experimentId);
  const author = useAuthorExperimentPlan(experimentId);

  const view = resolvePlanGate({ planVersionId, baselineApprovedBy, navigateToReviewOnAuthor });
  const reviewHref = `/app/experiment-plans/${experimentId}/plan`;

  const openReviewIfAsked = () => {
    if (navigateToReviewOnAuthor) router.push(reviewHref);
  };
  const handleAuthor = () => {
    author.mutateAsync().then(openReviewIfAsked).catch(() => undefined);
  };

  switch (view.kind) {
    case "author":
      return <AuthorPlanCard author={author} experimentId={experimentId} onAuthor={handleAuthor} />;
    case "draftToAccept":
      return <DraftToAcceptCard freeze={freeze} />;
    case "draftToReview":
      return <DraftToReviewCard reviewHref={reviewHref} />;
    case "hidden":
      return null;
    default:
      return assertNever(view);
  }
}
