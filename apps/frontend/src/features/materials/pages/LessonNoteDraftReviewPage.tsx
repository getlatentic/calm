import { useState } from "react";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { PackRevisionChatPanel } from "@/features/pack-review/components/PackRevisionChatPanel";

import { LessonNoteDraftView } from "../components/LessonNoteDraftView";
import {
  useApproveLessonNoteDraft,
  useLessonNoteDraft,
} from "../hooks/useMaterials";
import { LessonNoteDraftManifest } from "../types";

/**
 * The teacher's review of a lesson-note draft: read it, revise it with feedback, and
 * approve it. A revision puts it back to pending, and an approval of text the teacher
 * has not seen since is refused by the server.
 */
export function LessonNoteDraftReviewPage({
  artefactId,
}: {
  artefactId: string;
}) {
  const draftQuery = useLessonNoteDraft(artefactId);
  const approve = useApproveLessonNoteDraft(artefactId);
  const [revised, setRevised] = useState<LessonNoteDraftManifest | null>(null);

  const draft = draftQuery.data;
  if (draftQuery.isLoading) {
    return (
      <main className="mx-auto max-w-3xl p-8 text-sm text-(--muted)">
        Loading draft…
      </main>
    );
  }
  if (draftQuery.isError || !draft) {
    return (
      <main className="mx-auto max-w-3xl p-8 text-center">
        <h1 className="text-xl font-semibold text-(--ink)">
          Lesson-note draft not found
        </h1>
      </main>
    );
  }

  const manifest = revised ?? draft.manifest;
  const approved = draft.review_status === "approved" && revised === null;

  return (
    <main className="mx-auto grid w-full max-w-[78rem] gap-6 p-6 md:grid-cols-[minmax(0,1fr)_22rem] md:p-8">
      <div className="space-y-5">
        <header className="space-y-1">
          <p className="text-sm uppercase tracking-wide text-(--accent-deep)">
            Lesson-note draft
          </p>
          <h1 className="text-2xl font-semibold text-(--ink)">
            {manifest.lesson_title || manifest.topic || "Lesson note"}
          </h1>
          <p className="text-sm text-(--muted)">
            {[manifest.subject, manifest.grade, manifest.topic]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="text-xs text-(--ink-2)">
            Drafted from your accepted plan. It is a draft for you to check,
            never your own lesson note.
          </p>
        </header>
        <LessonNoteDraftView manifest={manifest} />
      </div>

      <aside className="space-y-4">
        <section className="space-y-3 rounded-2xl border border-(--line) bg-(--surface) p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-(--ink)">
              Your decision
            </h2>
            <Badge variant={approved ? "success" : "warning"}>
              {approved ? "Approved" : "Pending approval"}
            </Badge>
          </div>
          {approve.isError ? (
            <p className="text-xs text-(--danger-ink)">
              The draft changed since you opened it. Reload and review it again.
            </p>
          ) : null}
          <Button
            isLoading={approve.isPending}
            disabled={approved || revised !== null}
            onClick={() => approve.mutate(draft.version)}
          >
            Approve the draft
          </Button>
          {revised !== null ? (
            <p className="text-xs text-(--muted)">
              Reload to approve the revised draft.
            </p>
          ) : null}
        </section>
        <PackRevisionChatPanel<LessonNoteDraftManifest>
          artefactId={artefactId}
          artefactType="lesson_note_draft"
          onRevised={setRevised}
          description="Tell the model what to change; it revises the draft and keeps every other part as it is."
          placeholder="e.g. Add a second worked example to step 2 with larger numbers"
        />
      </aside>
    </main>
  );
}
