import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button } from "@/shared/components/ui/button";
import { Stack } from "@/shared/components/ui/Layout";
import { ErrorText, MutedText } from "@/shared/components/ui/Text";

export function PlanLoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Stack gap={3} className="items-start px-8 py-6">
      <ErrorText>The plan could not be loaded.</ErrorText>
      <Button size="sm" variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </Stack>
  );
}

export function PlanLoading() {
  return <PageSkeleton label="Loading the plan" className="px-8 py-6" />;
}

export function PlanMissing() {
  return <MutedText className="px-8 py-6">This plan was not found.</MutedText>;
}
