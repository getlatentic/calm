import { useMemo, useState } from "react";

import type { ClassworkCoverage, ManualClassworkContext } from "../api/manualClasswork";
import {
  buildManualClassworkPayload,
  draftFromExistingItems,
  emptyClassworkDraft,
  manualClassworkIssues,
  type ClassworkDraft,
  type ClassworkItemDraft,
} from "../manualClassworkDraft";
import {
  appendItem,
  derivableItems,
  type DerivableItem,
  misconceptionRequest,
  removeItem,
  replaceItem,
  withSuggestedMisconceptions,
} from "../manualClassworkEdits";
import {
  useClassworkContext,
  useCreateExperimentManualClasswork,
  useDeriveMisconceptions,
} from "./useManualClasswork";

/** Everything the entry form shows and does once the lesson has loaded and is still open. */
export type ManualClassworkEditor = {
  lesson: ManualClassworkContext;
  draft: ClassworkDraft;
  issues: string[];
  objectiveText: Map<string, string | null | undefined>;
  canSuggest: boolean;
  isSuggesting: boolean;
  suggestFailed: boolean;
  isSaving: boolean;
  saveError: string | null;
  coverage: ClassworkCoverage | null;
  addItem: () => void;
  changeItem: (index: number, next: ClassworkItemDraft) => void;
  removeItem: (index: number) => void;
  suggestMisconceptions: () => void;
  save: () => void;
};

export type ManualClassworkEntry =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "locked" }
  | { status: "editing"; editor: ManualClassworkEditor };

/** The draft is the teacher's edits when there are any, else the items already saved, else one blank item. */
function useClassworkDraft(saved: ClassworkDraft | null) {
  const [blank] = useState(emptyClassworkDraft);
  const [edited, setEdited] = useState<ClassworkDraft | null>(null);
  const change = (next: (current: ClassworkDraft) => ClassworkDraft) =>
    setEdited((previous) => next(previous ?? saved ?? blank));
  return { draft: edited ?? saved ?? blank, change };
}

type ChangeDraft = (next: (current: ClassworkDraft) => ClassworkDraft) => void;

function useMisconceptionSuggestions(
  planVersionId: string,
  derivable: DerivableItem[],
  change: ChangeDraft
) {
  const derive = useDeriveMisconceptions();
  const suggest = () =>
    derive.mutate(
      { planVersionId, items: misconceptionRequest(derivable) },
      {
        onSuccess: (response) =>
          change((current) => withSuggestedMisconceptions(current, derivable, response)),
      }
    );
  return { suggest, isPending: derive.isPending, isError: derive.isError };
}

function useSaveClasswork(experimentId: string, draft: ClassworkDraft) {
  const create = useCreateExperimentManualClasswork();
  const [coverage, setCoverage] = useState<ClassworkCoverage | null>(null);
  const save = () => {
    setCoverage(null);
    create.mutate(
      { experimentId, items: buildManualClassworkPayload(draft).items },
      { onSuccess: setCoverage }
    );
  };
  return { save, coverage, isPending: create.isPending, error: create.error?.message ?? null };
}

/** Models one lesson's classwork entry: the loaded lesson, the draft being edited, and its save. */
export function useManualClassworkEntry(
  experimentId: string,
  planVersionId: string
): ManualClassworkEntry {
  const context = useClassworkContext(planVersionId);
  const lesson = context.data;
  const saved = useMemo(() => (lesson ? draftFromExistingItems(lesson.items) : null), [lesson]);
  const { draft, change } = useClassworkDraft(saved);
  const derivable = derivableItems(draft);
  const suggestions = useMisconceptionSuggestions(planVersionId, derivable, change);
  const saving = useSaveClasswork(experimentId, draft);

  if (context.isLoading) return { status: "loading" };
  if (context.isError || !lesson) return { status: "failed" };
  if (lesson.released) return { status: "locked" };

  const objectiveIds = new Set(lesson.objectives.map((objective) => objective.lesson_objective_id));
  return {
    status: "editing",
    editor: {
      lesson,
      draft,
      issues: manualClassworkIssues(draft, objectiveIds),
      objectiveText: new Map(
        lesson.objectives.map((objective) => [objective.lesson_objective_id, objective.objective_text])
      ),
      canSuggest: derivable.length > 0,
      isSuggesting: suggestions.isPending,
      suggestFailed: suggestions.isError,
      isSaving: saving.isPending,
      saveError: saving.error,
      coverage: saving.coverage,
      addItem: () => change(appendItem),
      changeItem: (index, next) => change((current) => replaceItem(current, index, next)),
      removeItem: (index) => change((current) => removeItem(current, index)),
      suggestMisconceptions: suggestions.suggest,
      save: saving.save,
    },
  };
}
