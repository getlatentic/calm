import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button } from "@/shared/components/ui/button";
import { Stack } from "@/shared/components/ui/Layout";
import { ErrorText, MutedText } from "@/shared/components/ui/Text";

export function PlanLoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Stack className="items-start px-8 py-6" gap={3}>
      <ErrorText>The plan could not be loaded.</ErrorText>
      <Button size="sm" variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </Stack>
  );
}

export function PlanLoading() {
  return <PageSkeleton className="px-8 py-6" label="Loading the plan" />;
}

export function PlanMissing() {
  return <MutedText className="px-8 py-6">This plan was not found.</MutedText>;
}
