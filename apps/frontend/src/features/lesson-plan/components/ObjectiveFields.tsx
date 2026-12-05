import { Textarea } from "@/shared/components/ui/textarea";

import type { Objective } from "./editorTypes";

import { NoObjectives } from "./EditorParts";

/** One box for each objective's words, or a note that there are none. */
export function ObjectiveFields({
  objectives,
  onText,
}: {
  objectives: readonly Objective[];
  onText: (index: number, text: string) => void;
}) {
  if (objectives.length === 0) {
    return <NoObjectives />;
  }
  const fields = objectives.map((objective, index) => ({ objective, index, label: `Objective ${index + 1}` }));
  return (
    <>
      {fields.map(({ objective, index, label }) => (
        <Textarea
          key={objective.lesson_objective_id}
          aria-label={label}
          rows={2}
          value={objective.objective_text}
          onChange={(event) => onText(index, event.target.value)}
        />
      ))}
    </>
  );
}
