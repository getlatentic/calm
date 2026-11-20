import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { Button } from "@/shared/components/ui/button";

import { previewStartOver, startOver } from "../api/startOver";
import { summariseStartOver } from "../lib/startOver";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

const BLOCKED: [RegExp, string][] = [
  [/study ran on this lesson/, "This is one of the study's own lessons, so it cannot be cleared."],
];

const blockedText = (reasons: string[]): string =>
  reasons.map((reason) => BLOCKED.find(([pattern]) => pattern.test(reason))?.[1] ?? reason).join(" ");

/** A quiet way to clear what was made for the lesson and begin it again, after a clear warning. */
export function StartOver({ lessonPeriodId }: { lessonPeriodId: string }) {
  const { currentWorkspace } = useTeachingWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const preview = useQuery({
    queryKey: ["start-over", workspaceId, lessonPeriodId],
    queryFn: () => previewStartOver(workspaceId, lessonPeriodId),
    enabled: open && Boolean(workspaceId),
    gcTime: 0,
  });
  const clear = useMutation({
    mutationFn: () => startOver(workspaceId, lessonPeriodId),
    onSuccess: () => {
      setOpen(false);
      void queryClient.invalidateQueries();
    },
  });

  if (!open) {
    return (
      <Button
        variant="link"
        onClick={() => setOpen(true)}
        className="h-auto self-start p-0 text-xs font-normal text-muted-foreground underline hover:text-foreground"
      >
        Start this lesson over
      </Button>
    );
  }
  const summary = summariseStartOver(preview.data?.counts ?? {});
  const blocked = preview.data?.blocked ?? [];
  return (
    <section
      aria-label="Start this lesson over"
      className="flex flex-col gap-3 border border-border bg-card p-4"
    >
      <h2 className="text-sm font-semibold text-foreground">Start this lesson over</h2>
      {preview.isLoading ? <ContentSkeleton label="Checking what would go" /> : null}
      {preview.isError ? <p className="text-sm text-destructive">Couldn&apos;t check this lesson.</p> : null}
      {blocked.length > 0 ? (
        <p role="alert" className="text-sm text-foreground">
          {blockedText(blocked)}
        </p>
      ) : preview.data ? (
        <p className="text-sm text-foreground">
          {summary
            ? `This clears what was made for the lesson: ${summary}. `
            : "Nothing was made for this lesson yet. "}
          The lesson and your class stay. This cannot be undone.
        </p>
      ) : null}
      {clear.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Couldn&apos;t clear the lesson. Nothing was changed.
        </p>
      ) : null}
      <div className="flex gap-2">
        {preview.data && blocked.length === 0 && summary ? (
          <Button variant="destructive" size="sm" disabled={clear.isPending} onClick={() => clear.mutate()}>
            {clear.isPending ? "Clearing…" : "Clear this lesson"}
          </Button>
        ) : null}
        <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </section>
  );
}
