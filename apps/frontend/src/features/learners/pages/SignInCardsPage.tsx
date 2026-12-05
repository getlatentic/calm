import { useQuery } from "@tanstack/react-query";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { formatClassLabel } from "@/features/teaching-workspace/lib/labels";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button } from "@/shared/components/ui/button";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";

import { getClassSignIns } from "../api/signIns";
import { CardGrid, CardsHeader, CardsLayout, CardsTitle } from "../components/LearnerParts";
import { SignInCardView } from "../components/SignInCardView";
import { rowsWithSignIn, signInCardsSubtitle } from "../lib/signInCards";

/** ``/app/learners/sign-in-cards``: the open class's sign-in cards, to print. */
export function SignInCardsPage() {
  const { currentWorkspace } = useTeachingWorkspace();
  const classId = currentWorkspace?.class_id ?? "";
  const signIns = useQuery({
    queryKey: ["class-sign-ins", classId],
    queryFn: () => getClassSignIns(classId),
    enabled: Boolean(classId),
  });
  const withSignIn = rowsWithSignIn(signIns.data);
  const without = (signIns.data ?? []).length - withSignIn.length;
  const classLabel = currentWorkspace ? formatClassLabel(currentWorkspace) : "";
  const subtitle = signInCardsSubtitle(classLabel, without);
  const nothingToPrint = withSignIn.length === 0;

  return (
    <CardsLayout>
      <CardsHeader>
        <CardsTitle
          subtitle={subtitle}
          title="Sign-in cards"
        />
        <Button disabled={nothingToPrint} size="sm" variant="outline" onClick={() => window.print()}>
          Print
        </Button>
      </CardsHeader>
      {signIns.isError && <ErrorMessage>The sign-in cards could not be loaded.</ErrorMessage>}
      {signIns.isLoading && <ContentSkeleton label="Loading" />}
      <CardGrid>
        {withSignIn.map((row) => (
          <SignInCardView
            key={row.learner_id}
            fullName={row.full_name}
            password={row.starting_password}
            username={row.username}
          />
        ))}
      </CardGrid>
    </CardsLayout>
  );
}
