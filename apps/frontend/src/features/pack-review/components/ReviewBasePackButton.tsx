import { useGenerateContent } from "@/features/content/hooks/useContent";
import { parseGenerateError } from "@/features/lesson-plan/lib/generateError";
import { Button } from "@/shared/components/ui/button";
import { useRouter } from "@/shared/router";

/** Why a class note could not be made, when the teacher can act on the reason. */
const REFUSALS: Record<string, string> = {
  class_revision_note_is_made_by_the_lessons_experiment:
    "Made in this lesson's preparation, by “Create the class revision note”.",
};

/**
 * Opens the class-level revision note for a lesson so the teacher can review, revise and
 * approve it. It is made (as pending) on first use, as a job, and the teacher is taken to
 * its review screen once it exists; one made already opens at once.
 */
export function ReviewBasePackButton({
  planVersionId,
}: {
  planVersionId: string;
}) {
  const router = useRouter();
  const note = useGenerateContent(planVersionId, "revision-note");
  const buttonLabel = note.isPending ? "Writing the revision note…" : "Review the revision note";
  const refusal = REFUSALS[parseGenerateError(note.error)] ?? "Couldn't make it — try again.";
  const openNote = () => {
    note
      .createAsync({})
      .then((made) => router.push(`/app/pack-reviews/${made.content_id}`))
      .catch(() => undefined);
  };

  return (
    <span className="inline-flex items-center gap-2">
      <Button
        isLoading={note.isPending}
        size="sm"
        variant="ghost"
        onClick={openNote}
      >
        {buttonLabel}
      </Button>
      {note.isError && (
        <span className="text-xs text-destructive">
          {refusal}
        </span>
      )}
    </span>
  );
}
