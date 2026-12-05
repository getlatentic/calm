import { useId } from "react";

import { Button } from "@/shared/components/ui/button";

import type {
  KnowledgeComponentOption,
  ManualClassworkObjective,
} from "../api/manualClasswork";
import type { ClassworkItemDraft } from "../manualClassworkDraft";
import { ClassworkOptionsFieldset } from "./ClassworkOptionsFieldset";
import {
  DifficultyField,
  KnowledgeComponentField,
  ObjectiveField,
  QuestionField,
} from "./ClassworkItemFields";

function ItemHeading({ index, onRemove }: { index: number; onRemove: () => void }) {
  const number = index + 1;
  return (
    <div className="flex items-center justify-between border-b border-border pb-2">
      <p className="text-sm font-semibold text-foreground">Item {number}</p>
      <Button
        variant="link"
        size="sm"
        onClick={onRemove}
        className="h-auto px-0 font-normal text-muted-foreground hover:text-destructive hover:no-underline"
      >
        Remove
      </Button>
    </div>
  );
}

/**
 * Enter one MCQ classwork item: tag it to a lesson objective, write the stem and
 * options, and mark the correct one. The optional knowledge component and difficulty
 * mirror what the generated diagnostic stores. (Per-distractor misconceptions are
 * derived later, in FD-03 — not entered here.)
 */
export function ManualClassworkItemCard({
  item,
  index,
  objectives,
  knowledgeComponents,
  onChange,
  onRemove,
}: {
  item: ClassworkItemDraft;
  index: number;
  objectives: ManualClassworkObjective[];
  knowledgeComponents: KnowledgeComponentOption[];
  onChange: (next: ClassworkItemDraft) => void;
  onRemove: () => void;
}) {
  const id = useId();
  return (
    <article className="space-y-4 border border-input bg-card p-4">
      <ItemHeading index={index} onRemove={onRemove} />
      <ObjectiveField
        id={`${id}-objective`}
        value={item.lessonObjectiveId}
        objectives={objectives}
        onChange={(lessonObjectiveId) => onChange({ ...item, lessonObjectiveId })}
      />
      <QuestionField
        id={`${id}-stem`}
        value={item.stem}
        onChange={(stem) => onChange({ ...item, stem })}
      />
      <ClassworkOptionsFieldset item={item} onChange={onChange} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <KnowledgeComponentField
          id={`${id}-kc`}
          value={item.knowledgeComponentId}
          knowledgeComponents={knowledgeComponents}
          onChange={(knowledgeComponentId) => onChange({ ...item, knowledgeComponentId })}
        />
        <DifficultyField
          id={`${id}-difficulty`}
          value={item.difficulty}
          onChange={(difficulty) => onChange({ ...item, difficulty })}
        />
      </div>
    </article>
  );
}
