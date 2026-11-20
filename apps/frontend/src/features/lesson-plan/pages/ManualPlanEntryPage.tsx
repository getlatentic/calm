import { useMemo, useState } from "react";

import { useRouter } from "@/shared/router";

import { planPath } from "../lib/planPaths";

import { AttachmentField } from "@/shared/components/ui/AttachmentField";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { RichContentEditor } from "@/shared/components/ui/RichContentEditor";
import { Textarea } from "@/shared/components/ui/textarea";

import { ImportFromDocument } from "../components/ImportFromDocument";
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
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

const labelClass =
  "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";

/**
 * Manual lesson-plan entry (FD-01): a teacher or researcher transcribes a
 * teacher-authored plan, maps each objective to a curriculum objective, then
 * creates a draft and freezes it (without auto-generating a diagnostic — the
 * teacher brings their own classwork). The lesson is fixed by the URL/experiment,
 * so its identity is shown read-only, never edited by hand.
 */
export default function ManualPlanEntryPage({
  initialSessionId = "",
  experimentId,
}: {
  initialSessionId?: string;
  experimentId?: string;
}) {
  const router = useRouter();
  const sessionId = initialSessionId;
  const [draft, setDraft] = useState<ManualPlanDraft>(emptyManualPlanDraft);
  const [createdVersionId, setCreatedVersionId] = useState<string | null>(null);
  const [originalDocId, setOriginalDocId] = useState<string | null>(null);

  const context = useManualPlanContext(sessionId);
  const createPlan = useCreateManualPlan();
  const createExperimentPlan = useCreateExperimentManualPlan();
  const approvePlan = useApprovePlan();

  const curriculumOptions = useMemo(
    () => context.data?.curriculum_objectives ?? [],
    [context.data],
  );
  const curriculumById = useMemo(
    () =>
      new Map(
        curriculumOptions.map((option) => [
          option.curriculum_objective_id,
          option,
        ]),
      ),
    [curriculumOptions],
  );
  const issues = manualDraftIssues(draft);
  const patch = (next: Partial<ManualPlanDraft>) =>
    setDraft((current) => ({ ...current, ...next }));

  const creating = experimentId
    ? createExperimentPlan.isPending
    : createPlan.isPending;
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
      createExperimentPlan.mutate(
        {
          experimentId,
          sessionPlan,
          originalDocumentAttachmentId: originalDocId,
        },
        {
          onSuccess: () =>
            router.push(`/app/experiment-plans/${experimentId}`),
        },
      );
      return;
    }
    createPlan.mutate(
      { sessionId, sessionPlan },
      { onSuccess: (result) => router.push(planPath(result.version_id)) },
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-foreground">
          {experimentId
            ? "Enter a teacher-authored plan"
            : "Write the plan by hand"}
        </h1>
        <p className="text-xs text-muted-foreground">
          The lesson and its curriculum objective are fixed.
        </p>
      </header>

      {context.isLoading ? (
        <Card><CardContent>
          <ContentSkeleton label="Loading lesson" />
        </CardContent></Card>
      ) : context.isError || !context.data ? (
        <Card><CardContent>
          <p className="text-sm text-destructive">
            Could not load that lesson.
          </p>
        </CardContent></Card>
      ) : (
        <>
          {experimentId ? (
            <>
              <Card><CardContent className="space-y-1">
                <p className={labelClass}>Lesson</p>
                <h2 className="text-lg font-semibold text-foreground">
                  {context.data.subtopic}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {[
                    context.data.subject,
                    context.data.grade,
                    context.data.term,
                    `Week ${context.data.week}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="text-sm text-muted-foreground">
                  Topic: {context.data.topic}
                </p>
                <p className="text-xs text-muted-foreground">
                  {context.data.curriculum_objectives.length} curriculum
                  objective
                  {context.data.curriculum_objectives.length === 1
                    ? ""
                    : "s"}{" "}
                  to map your objectives to.
                </p>
              </CardContent></Card>

              <ImportFromDocument
                sessionId={context.data.session_id}
                experimentId={experimentId}
                onImported={(plan) =>
                  experimentId
                    ? router.push(
                        `/app/experiment-plans/${experimentId}`,
                      )
                    : setCreatedVersionId(plan.plan_version_id)
                }
              />
            </>
          ) : null}

          {experimentId ? (
            <Card><CardContent className="space-y-2">
              <AttachmentField
                value={originalDocId}
                kind="lesson_plan_document"
                label="Photo of the teacher's original plan (optional)"
                onChange={setOriginalDocId}
              />
            </CardContent></Card>
          ) : null}

          <Card><CardContent className="space-y-3">
            <p className={labelClass}>Introduction</p>
            <Input
              value={draft.intro.title}
              placeholder="Intro title"
              onChange={(event) =>
                patch({ intro: { ...draft.intro, title: event.target.value } })
              }
            />
            <RichContentEditor
              value={draft.intro.content}
              onChange={(text) =>
                patch({ intro: { ...draft.intro, content: text } })
              }
              rows={2}
              placeholder="How the lesson opens / prior knowledge activated"
            />
          </CardContent></Card>

          <Card><CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <p className={labelClass}>Objectives</p>
              <Button
                variant="secondary"
                onClick={() =>
                  patch({
                    objectives: [...draft.objectives, emptyObjectiveDraft()],
                  })
                }
              >
                + Add objective
              </Button>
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
                      i === index ? next : current,
                    ),
                  })
                }
                onRemove={() =>
                  patch({
                    objectives: draft.objectives.filter((_, i) => i !== index),
                  })
                }
              />
            ))}
          </CardContent></Card>

          <Card><CardContent className="space-y-2">
            <span className={labelClass}>Evaluation summary</span>
            <Textarea
              rows={2}
              value={draft.evaluationSummary}
              onChange={(event) =>
                patch({ evaluationSummary: event.target.value })
              }
            />
          </CardContent></Card>

          <Card><CardContent className="space-y-5">
            <div className="space-y-1">
              <StringListField
                label="Common misconceptions to address while teaching"
                items={draft.misconceptions}
                onChange={(items) => patch({ misconceptions: items })}
              />
            </div>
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
          </CardContent></Card>

          {experimentId && issues.length > 0 ? (
            <Card
       className="border border-warning/30 bg-warning/30"
     ><CardContent>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-warning">
                Before you can create the plan
              </p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </CardContent></Card>
          ) : null}

          {createError ? (
            <p className="text-sm text-destructive">
              {createError || "Could not create the plan."}
            </p>
          ) : null}

          {experimentId && createdVersionId ? (
            <ConfirmFreeze
              versionId={createdVersionId}
              isFreezing={approvePlan.isPending}
              isFrozen={approvePlan.isSuccess}
              error={
                approvePlan.isError
                  ? (approvePlan.error as Error).message
                  : null
              }
              onFreeze={() =>
                approvePlan.mutate({ versionId: createdVersionId })
              }
            />
          ) : (
            <div className="sticky bottom-0 -mx-1 flex items-center gap-3 border border-input bg-card px-4 py-3">
              <p className="flex-1 text-sm text-foreground">
                {issues.length > 0 ? (
                  <>
                    <span className="font-semibold">
                      {issues.length} left to fill
                    </span>
                    <span className="sr-only">: {issues.join(". ")}</span>
                  </>
                ) : (
                  "Ready to create"
                )}
              </p>
              <Button
                isLoading={creating}
                disabled={issues.length > 0}
                onClick={submit}
              >
                {experimentId
                  ? "Create plan & continue to freeze"
                  : "Create draft plan"}
              </Button>
            </div>
          )}
        </>
      )}
    </main>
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
    <Card><CardContent className="space-y-2">
      <p className="text-sm text-foreground">
        Draft created (version <span className="font-mono">{versionId}</span>).
      </p>
      {isFrozen ? (
        <p className="text-sm text-primary">
          Plan confirmed and frozen. No diagnostic was generated — add the
          teacher&apos;s classwork next.
        </p>
      ) : (
        <Button isLoading={isFreezing} onClick={onFreeze}>
          Confirm &amp; freeze (no diagnostic)
        </Button>
      )}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </CardContent></Card>
  );
}
