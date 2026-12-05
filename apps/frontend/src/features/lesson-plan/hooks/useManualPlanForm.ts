import { useState } from "react";

import { useRouter } from "@/shared/router";

import { experimentPlanPath, planPath } from "../lib/planPaths";
import {
  buildManualSessionPlanContent,
  emptyManualPlanDraft,
  manualDraftIssues,
  type ManualPlanDraft,
} from "../manualDraft";
import {
  useCreateExperimentManualPlan,
  useCreateManualPlan,
  useManualPlanContext,
} from "./useManualPlanEntry";

type SessionPlanContent = ReturnType<typeof buildManualSessionPlanContent>;

/** Creating the plan from what was typed, for the lesson or for an experiment, and going to it. */
function usePlanCreation({ sessionId, experimentId }: { experimentId?: string; sessionId: string; }) {
  const router = useRouter();
  const createPlan = useCreateManualPlan();
  const createExperimentPlan = useCreateExperimentManualPlan();
  const creation = experimentId ? createExperimentPlan : createPlan;
  const create = (sessionPlan: SessionPlanContent, originalDocumentAttachmentId: null | string) => {
    if (experimentId) {
      createExperimentPlan.mutate(
        { experimentId, sessionPlan, originalDocumentAttachmentId },
        { onSuccess: () => router.push(experimentPlanPath(experimentId)) },
      );
      return;
    }
    createPlan.mutate(
      { sessionId, sessionPlan },
      { onSuccess: (result) => router.push(planPath(result.version_id)) },
    );
  };
  return {
    create,
    creating: creation.isPending,
    createError: creation.isError ? creation.error.message : null,
    openExperimentPlan: () => experimentId && router.push(experimentPlanPath(experimentId)),
  };
}

/** The draft a teacher types, what is still missing from it, and creating the plan from it. */
export function useManualPlanForm({
  sessionId,
  experimentId,
}: {
  experimentId?: string;
  sessionId: string;
}) {
  const [draft, setDraft] = useState<ManualPlanDraft>(emptyManualPlanDraft);
  const [originalDocId, setOriginalDocId] = useState<null | string>(null);
  const context = useManualPlanContext(sessionId);
  const { create, ...creation } = usePlanCreation({ sessionId, experimentId });
  const options = context.data?.curriculum_objectives ?? [];

  const submit = () => {
    const byId = new Map(options.map((option) => [option.curriculum_objective_id, option]));
    create(buildManualSessionPlanContent(draft, byId), originalDocId);
  };

  return {
    context,
    draft,
    patch: (next: Partial<ManualPlanDraft>) =>
      setDraft((current) => ({ ...current, ...next })),
    issues: manualDraftIssues(draft),
    curriculumOptions: options,
    originalDocId,
    setOriginalDocId,
    submit,
    ...creation,
  };
}
