import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button } from "@/shared/components/ui/button";
import { ButtonRow } from "@/shared/components/ui/ButtonRow";
import { BodyText, ErrorText } from "@/shared/components/ui/Text";
import { assertNever } from "@/shared/lib/assertNever";

import { useStartOver } from "../hooks/useStartOver";
import { canClear, clearsText, startOverNoticeOf, type StartOverNotice } from "../lib/startOverNotice";
import { StartOverLink, StartOverPanel } from "./StartOverParts";

function NoticeText({ notice }: { notice: StartOverNotice }) {
  switch (notice.kind) {
    case "none":
      return null;
    case "blocked":
      return <BodyText role="alert">{notice.text}</BodyText>;
    case "clears":
      return <BodyText>{clearsText(notice.summary)}</BodyText>;
    default:
      return assertNever(notice);
  }
}

/** A quiet way to clear what was made for the lesson and begin it again, after a clear warning. */
export function StartOver({ lessonPeriodId }: { lessonPeriodId: string }) {
  const { open, setOpen, preview, clear } = useStartOver(lessonPeriodId);
  if (!open) return <StartOverLink onClick={() => setOpen(true)} />;

  const notice = startOverNoticeOf(preview.data);
  const clearable = canClear(notice);
  const clearLabel = clear.isPending ? "Clearing…" : "Clear this lesson";
  return (
    <StartOverPanel>
      {preview.isLoading && <ContentSkeleton label="Checking what would go" />}
      {preview.isError && <ErrorText>Couldn&apos;t check this lesson.</ErrorText>}
      <NoticeText notice={notice} />
      {clear.isError && (
        <ErrorText role="alert">
          Couldn&apos;t clear the lesson. Nothing was changed.
        </ErrorText>
      )}
      <ButtonRow spacing="close">
        {clearable && (
          <Button variant="destructive" size="sm" disabled={clear.isPending} onClick={() => clear.mutate()}>
            {clearLabel}
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </ButtonRow>
    </StartOverPanel>
  );
}
