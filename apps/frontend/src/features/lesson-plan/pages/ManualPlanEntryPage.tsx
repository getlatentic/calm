import { useMemo, useState } from "react";

import { useRouter } from "@/shared/router";

import { Button } from "@/shared/components/ui/Button";

import { ManualObjectiveCard } from "../components/ManualObjectiveCard";
import { StringListField } from "../components/StringListField";
import {
  useApprovePlan,
  useCreateExperimentManualPlan,
  useCreateManualPlan,
  useManualPlanContext,
} from "../hooks/useManualPlanEntry";
import {
  buildManualSessionPlanContent,
  emptyManualPlanDraft,
  emptyObjectiveDraft,
  manualDraftIssues,
  type ManualPlanDraft,
} from "../manualDraft";

const fieldClass =
  "w-full border border-(--line-2) bg-(--surface) px-3 py-2 text-sm text-(--ink) outline-none focus:border-(--accent)";
const labelClass = "text-[11px] font-semibold uppercase tracking-[0.14em] text-(--muted)";

/**
 * Manual lesson-plan entry (FD-01): a teacher or researcher transcribes a
 * teacher-authored plan, maps each objective to a curriculum objective, then
 * creates a draft and freezes it (without auto-generating a diagnostic — the
 * teacher brings their own classwork). Lives under `/research/teacher`, so both
 * teacher and research_manager may use it.
 */
export default function ManualPlanEntryPage({
  initialSessionId = "",
  experimentId,
}: {
  initialSessionId?: string;
  /** When set, the plan is created against (and linked to) this experiment, and
   *  the page returns to lesson-prep to freeze; otherwise it's a standalone plan
   *  the page creates + freezes inline. */
  experimentId?: string;
}) {
  const router = useRouter();
  const [sessionId, setSessionId] = useState(initialSessionId);
  const [draft, setDraft] = useState<ManualPlanDraft>(emptyManualPlanDraft);
  const [createdVersionId, setCreatedVersionId] = useState<string | null>(null);

  const context = useManualPlanContext(sessionId);
  const createPlan = useCreateManualPlan();
  const createExperimentPlan = useCreateExperimentManualPlan();
  const approvePlan = useApprovePlan();

  const curriculumOptions = context.data?.curriculum_objectives ?? [];
  const curriculumById = useMemo(
    () => new Map(curriculumOptions.map((option) => [option.curriculum_objective_id, option])),
    [curriculumOptions]
  );
  const issues = manualDraftIssues(draft);

  const patch = (next: Partial<ManualPlanDraft>) =>
    setDraft((current) => ({ ...current, ...next }));

  const creating = experimentId ? createExperimentPlan.isPending : createPlan.isPending;
  const createError = experimentId
    ? createExperimentPlan.isError
      ? (createExperimentPlan.error as Error).message
      : null
    : createPlan.isError
      ? (createPlan.error as Error).message
      : null;

  const submit = () => {
    setCreatedVersionId(null);
    const sessionPlan = buildManualSessionPlanContent(draft, curriculumById);
    if (experimentId) {
      // Experiment mode: create + link, then return to lesson-prep to freeze.
      createExperimentPlan.mutate(
        { experimentId, sessionPlan },
        { onSuccess: () => router.push(`/research/teacher/experiment-plans/${experimentId}`) }
      );
      return;
    }
    createPlan.mutate(
      { sessionId, sessionPlan },
      { onSuccess: (result) => setCreatedVersionId(result.version_id) }
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-lg font-semibold text-(--ink)">Enter a lesson plan</h1>
        <p className="text-sm text-(--muted)">
          Transcribe a teacher-authored plan. Identity and curriculum objectives come from the
          selected lesson; you enter the objectives and instructional content.
        </p>
      </header>

      <section className="space-y-2">
        {experimentId ? null : (
          <>
            <label className={labelClass}>Lesson (session id)</label>
            <input
              className={fieldClass}
              value={sessionId}
              placeholder="lesson period id"
              onChange={(event) => setSessionId(event.target.value.trim())}
            />
          </>
        )}
        {context.isError ? (
          <p className="text-sm text-(--danger-ink)">Lesson not found for that id.</p>
        ) : null}
        {context.data ? (
          <p className="text-sm text-(--ink-2)">
            {context.data.subject} · {context.data.grade} · {context.data.term} · Week{" "}
            {context.data.week} — <span className="font-medium">{context.data.subtopic}</span>{" "}
            ({context.data.topic})
          </p>
        ) : null}
      </section>

      {context.data ? (
        <>
          <section className="space-y-3 border-t border-(--line) pt-5">
            <p className={labelClass}>Introduction</p>
            <input
              className={fieldClass}
              value={draft.intro.title}
              placeholder="Intro title"
              onChange={(event) => patch({ intro: { ...draft.intro, title: event.target.value } })}
            />
            <textarea
              rows={2}
              className={fieldClass}
              value={draft.intro.content}
              placeholder="How the lesson opens / prior knowledge activated"
              onChange={(event) =>
                patch({ intro: { ...draft.intro, content: event.target.value } })
              }
            />
          </section>

          <section className="space-y-4 border-t border-(--line) pt-5">
            <div className="flex items-center justify-between">
              <p className={labelClass}>Objectives</p>
              <button
                type="button"
                onClick={() => patch({ objectives: [...draft.objectives, emptyObjectiveDraft()] })}
                className="text-xs font-semibold text-(--accent-deep) hover:underline"
              >
                add objective
              </button>
            </div>
            {draft.objectives.map((objective, index) => (
              <ManualObjectiveCard
                key={index}
                objective={objective}
                index={index}
                curriculumOptions={curriculumOptions}
                onChange={(next) =>
                  patch({
                    objectives: draft.objectives.map((current, i) =>
                      i === index ? next : current
                    ),
                  })
                }
                onRemove={() =>
                  patch({ objectives: draft.objectives.filter((_, i) => i !== index) })
                }
              />
            ))}
          </section>

          <section className="space-y-2 border-t border-(--line) pt-5">
            <label className={labelClass}>Evaluation summary</label>
            <textarea
              rows={2}
              className={fieldClass}
              value={draft.evaluationSummary}
              onChange={(event) => patch({ evaluationSummary: event.target.value })}
            />
          </section>

          <div className="space-y-5 border-t border-(--line) pt-5">
            <StringListField
              label="Misconceptions"
              items={draft.misconceptions}
              onChange={(items) => patch({ misconceptions: items })}
            />
            <StringListField
              label="Instructional materials"
              items={draft.instructionalMaterials}
              onChange={(items) => patch({ instructionalMaterials: items })}
            />
            <StringListField
              label="Entry behaviour"
              items={draft.entryBehaviour}
              onChange={(items) => patch({ entryBehaviour: items })}
            />
            <StringListField
              label="References"
              items={draft.references}
              onChange={(items) => patch({ references: items })}
            />
          </div>

          {issues.length > 0 ? (
            <ul className="list-disc space-y-1 border border-(--line-2) bg-(--surface-2) p-4 pl-8 text-sm text-(--ink-2)">
              {issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          ) : null}

          {createError ? (
            <p className="text-sm text-(--danger-ink)">
              {createError || "Could not create the plan."}
            </p>
          ) : null}

          {createdVersionId ? (
            <ConfirmFreeze
              versionId={createdVersionId}
              isFreezing={approvePlan.isPending}
              isFrozen={approvePlan.isSuccess}
              error={approvePlan.isError ? (approvePlan.error as Error).message : null}
              onFreeze={() =>
                approvePlan.mutate({ versionId: createdVersionId, autoGenerateDiagnostic: false })
              }
            />
          ) : (
            <Button isLoading={creating} disabled={issues.length > 0} onClick={submit}>
              {experimentId ? "Create plan & continue to freeze" : "Create draft plan"}
            </Button>
          )}
        </>
      ) : null}
    </div>
  );
}

function ConfirmFreeze({
  versionId,
  isFreezing,
  isFrozen,
  error,
  onFreeze,
}: {
  versionId: string;
  isFreezing: boolean;
  isFrozen: boolean;
  error: string | null;
  onFreeze: () => void;
}) {
  return (
    <div className="space-y-2 border border-(--line-2) bg-(--surface-2) p-4">
      <p className="text-sm text-(--ink)">
        Draft created (version <span className="font-mono">{versionId}</span>).
      </p>
      {isFrozen ? (
        <p className="text-sm text-(--accent-deep)">
          Plan confirmed and frozen. No diagnostic was generated — add the teacher&apos;s classwork
          next.
        </p>
      ) : (
        <Button isLoading={isFreezing} onClick={onFreeze}>
          Confirm &amp; freeze (no diagnostic)
        </Button>
      )}
      {error ? <p className="text-sm text-(--danger-ink)">{error}</p> : null}
    </div>
  );
}
