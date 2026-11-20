import { useQuery } from "@tanstack/react-query";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { formatClassLabel } from "@/features/teaching-workspace/lib/labels";
import { Button } from "@/shared/components/ui/button";

import { getClassSignIns } from "../api/signIns";
import { SignInCardView } from "../components/SignInCardView";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

/** ``/app/learners/sign-in-cards``: the open class's sign-in cards, to print. */
export function SignInCardsPage() {
  const { currentWorkspace } = useTeachingWorkspace();
  const classId = currentWorkspace?.class_id ?? "";
  const signIns = useQuery({
    queryKey: ["class-sign-ins", classId],
    queryFn: () => getClassSignIns(classId),
    enabled: Boolean(classId),
  });
  const withSignIn = (signIns.data ?? []).filter((row) => row.username !== null);
  const without = (signIns.data ?? []).length - withSignIn.length;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-8">
      <header className="flex items-start justify-between gap-4 print:hidden">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-foreground">Sign-in cards</h1>
          <p className="text-sm text-muted-foreground">
            {currentWorkspace ? formatClassLabel(currentWorkspace) : ""}
            {without > 0 ? ` · ${without} without a sign-in: reset one from the learner's page` : ""}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => window.print()} disabled={withSignIn.length === 0}>
          Print
        </Button>
      </header>
      {signIns.isError ? <p className="text-sm text-destructive">The sign-in cards could not be loaded.</p> : null}
      {signIns.isLoading ? <ContentSkeleton label="Loading" /> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2">
        {withSignIn.map((row) => (
          <SignInCardView
            key={row.learner_id}
            fullName={row.full_name}
            username={row.username ?? ""}
            password={row.starting_password}
          />
        ))}
      </div>
    </div>
  );
}
