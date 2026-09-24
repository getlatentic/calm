import { Link } from "@/shared/router";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import {
  useCreateLessonNoteDraft,
  useLatestLessonNoteDraft,
  useMaterials,
} from "../hooks/useMaterials";
import { LessonMaterialState, MaterialStatus, materialStatus } from "../status";
import { MaterialSpecification } from "../types";

function MaterialRow({
  specification,
  status,
  action,
}: {
  specification: MaterialSpecification;
  status: MaterialStatus;
  action: React.ReactNode;
}) {
  return (
    <li className="space-y-2 border-t border-(--line) pt-3 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-(--ink)">
          {specification.material}
        </p>
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>
      <p className="text-xs text-(--muted)">
        For {specification.audience} ·{" "}
        {specification.levels
          .map((level) => (level === "class_level" ? "class" : "each learner"))
          .join(" and ")}
      </p>
      <details className="text-xs text-(--ink-2)">
        <summary className="cursor-pointer text-(--accent-deep)">
          What this material must do (specification revision {specification.revision})
        </summary>
        <div className="mt-2 space-y-2">
          <p className="font-semibold">Structure</p>
          <ul className="list-disc pl-5">
            {specification.structure.map((part) => (
              <li key={part}>{part}</li>
            ))}
          </ul>
          <p className="font-semibold">Requirements</p>
          <ul className="list-disc pl-5">
            {specification.requirements.map((requirement) => (
              <li key={requirement}>{requirement}</li>
            ))}
          </ul>
          {specification.adaptable.length > 0 ? (
            <p>
              <span className="font-semibold">Adapted to a learner in:</span>{" "}
              {specification.adaptable.join(", ")}
            </p>
          ) : (
            <p>Never adapted to a learner.</p>
          )}
        </div>
      </details>
      <div>{action}</div>
    </li>
  );
}

/**
 * Every registered kind of material for this lesson, with where it stands and the
 * teacher's next action. The list comes from the server's registry, so a kind added
 * there appears here with its specification.
 */
export function LessonMaterialsCard({ state }: { state: LessonMaterialState }) {
  const materials = useMaterials();
  const draft = useLatestLessonNoteDraft(state.planVersionId);
  const createDraft = useCreateLessonNoteDraft(state.planVersionId);

  const row = (specification: MaterialSpecification) => {
    switch (specification.kind) {
      case "post_class_review_pack":
        return (
          <MaterialRow
            key={specification.kind}
            specification={specification}
            status={materialStatus(specification.kind, state, null)}
            action={
              state.reviewPack.artefactId ? (
                <Link
                  href={`/research/teacher/pack-reviews/${state.reviewPack.artefactId}`}
                  className="text-sm font-semibold text-(--accent-deep) hover:underline"
                >
                  Open the class review note →
                </Link>
              ) : null
            }
          />
        );
      case "diagnostic":
        return (
          <MaterialRow
            key={specification.kind}
            specification={specification}
            status={materialStatus(specification.kind, state, null)}
            action={
              state.classTest.ready ? (
                <Link
                  href={`/research/teacher/diagnostics/${state.planVersionId}`}
                  className="text-sm font-semibold text-(--accent-deep) hover:underline"
                >
                  Review the questions →
                </Link>
              ) : null
            }
          />
        );
      case "lesson_note_draft": {
        const current = draft.data;
        return (
          <MaterialRow
            key={specification.kind}
            specification={specification}
            status={materialStatus(specification.kind, state, current)}
            action={
              <div className="flex flex-wrap items-center gap-4">
                {current ? (
                  <Link
                    href={`/research/teacher/lesson-note-drafts/${current.artefact_id}`}
                    className="text-sm font-semibold text-(--accent-deep) hover:underline"
                  >
                    Review the draft →
                  </Link>
                ) : null}
                <Button
                  size="sm"
                  variant="secondary"
                  isLoading={createDraft.isPending}
                  onClick={() => createDraft.mutate()}
                >
                  {current ? "Draft it again" : "Draft a lesson note"}
                </Button>
                {createDraft.isError ? (
                  <span className="text-xs text-(--danger-ink)">
                    Couldn&apos;t draft it — try again.
                  </span>
                ) : null}
              </div>
            }
          />
        );
      }
      default:
        return (
          <MaterialRow
            key={specification.kind}
            specification={specification}
            status={materialStatus(specification.kind, state, null)}
            action={null}
          />
        );
    }
  };

  return (
    <section className="space-y-3 rounded-2xl border border-(--line) bg-(--surface) p-5">
      <div className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
          Materials for this lesson
        </p>
        <p className="text-sm text-(--ink-2)">
          Each is generated from your accepted plan and reaches no one until you
          approve it.
        </p>
      </div>
      {materials.isLoading ? (
        <p className="text-sm text-(--muted)">Loading…</p>
      ) : materials.isError ? (
        <p className="text-sm text-(--danger-ink)">
          Couldn&apos;t load the materials list.
        </p>
      ) : (
        <ul className="space-y-3">{(materials.data ?? []).map(row)}</ul>
      )}
    </section>
  );
}
