import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { assertNever } from "@/shared/lib/assertNever";

import { ClassworkCoverageReport } from "../components/ClassworkCoverageReport";
import { ClassworkItemsCard } from "../components/ClassworkItemsCard";
import { ClassworkLockedCard } from "../components/ClassworkLockedCard";
import { LessonSummaryCard } from "../components/LessonSummaryCard";
import { ManualClassworkHeader } from "../components/ManualClassworkHeader";
import { SaveIssuesCard } from "../components/SaveIssuesCard";
import {
  type ManualClassworkEditor,
  type ManualClassworkEntry,
  useManualClassworkEntry,
} from "../hooks/useManualClassworkEntry";

function ClassworkForm({ editor, experimentId }: { editor: ManualClassworkEditor; experimentId: string }) {
  const { issues, coverage, saveError } = editor;
  const hasIssues = issues.length > 0;
  const showSave = !coverage;
  return (
    <>
      <LessonSummaryCard lesson={editor.lesson} />
      <ClassworkItemsCard editor={editor} />
      {hasIssues && <SaveIssuesCard issues={issues} />}
      {saveError && <p className="text-sm text-destructive">{saveError}</p>}
      {coverage && (
        <ClassworkCoverageReport
          coverage={coverage}
          experimentId={experimentId}
          objectiveText={editor.objectiveText}
        />
      )}
      {showSave && (
        <Button disabled={hasIssues} isLoading={editor.isSaving} onClick={editor.save}>
          Save classwork
        </Button>
      )}
    </>
  );
}

function ClassworkBody({ entry, experimentId }: { entry: ManualClassworkEntry; experimentId: string }) {
  switch (entry.status) {
    case "editing":
      return <ClassworkForm editor={entry.editor} experimentId={experimentId} />;
    case "failed":
      return (
        <Card as="section">
          <CardContent>
            <p className="text-sm text-destructive">Could not load this lesson&apos;s classwork.</p>
          </CardContent>
        </Card>
      );
    case "loading":
      return (
        <Card as="section">
          <CardContent>
            <ContentSkeleton label="Loading lesson" />
          </CardContent>
        </Card>
      );
    case "locked":
      return <ClassworkLockedCard experimentId={experimentId} />;
    default:
      return assertNever(entry);
  }
}

/**
 * Manual classwork entry (FD-02): the teacher transcribes the lesson's real
 * classwork as MCQ items tagged to the frozen plan's objectives. Items persist as
 * exit-ticket items the scoring pipeline reads directly; a coverage report flags
 * objectives with no items. Edit-in-place — the form loads any items already saved.
 */
export default function ManualClassworkEntryPage({
  experimentId,
  planVersionId,
}: {
  experimentId: string;
  planVersionId: string;
}) {
  const entry = useManualClassworkEntry(experimentId, planVersionId);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-8">
      <ManualClassworkHeader />
      <ClassworkBody entry={entry} experimentId={experimentId} />
    </main>
  );
}
