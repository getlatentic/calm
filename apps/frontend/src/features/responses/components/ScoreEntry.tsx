import { Input } from "@/shared/components/ui/input";

import type { OnBehalfObjective } from "../api/onBehalf";
import type { ScoreDraft } from "../lib/responsePayload";

import { objectiveLabel } from "../lib/entryFacts";
import { Hint, ScoreList, ScoreRow, Stack } from "./ResponseParts";

const SCORE_INPUT = { className: "w-20", type: "number" } as const;

function ObjectiveScore({
  objective,
  scores,
  onChange,
}: {
  objective: OnBehalfObjective;
  onChange: (scores: ScoreDraft) => void;
  scores: ScoreDraft;
}) {
  const id = objective.lesson_objective_id;
  const draft = scores[id] ?? { score: "", max: "" };
  const setDraft = (next: Partial<{ max: string; score: string; }>) =>
    onChange({ ...scores, [id]: { ...draft, ...next } });
  const label = objectiveLabel(objective);
  return (
    <ScoreRow label={label}>
      <Input
        {...SCORE_INPUT}
        min={0}
        placeholder="got"
        value={draft.score}
        onChange={(event) => setDraft({ score: event.target.value })}
      />
      <span>/</span>
      <Input
        {...SCORE_INPUT}
        min={1}
        placeholder="of"
        value={draft.max}
        onChange={(event) => setDraft({ max: event.target.value })}
      />
    </ScoreRow>
  );
}

/** A score and a maximum for each objective, when the student's answers were not kept. */
export function ScoreEntry({
  objectives,
  scores,
  onChange,
}: {
  objectives: OnBehalfObjective[];
  onChange: (scores: ScoreDraft) => void;
  scores: ScoreDraft;
}) {
  return (
    <Stack gap={2}>
      <Hint>
        Enter how many each student got right per objective. This gives a band but no
        misconception (use Per question or Marked work to capture the mistake).
      </Hint>
      <ScoreList>
        {objectives.map((objective) => (
          <ObjectiveScore
            key={objective.lesson_objective_id}
            objective={objective}
            scores={scores}
            onChange={onChange}
          />
        ))}
      </ScoreList>
    </Stack>
  );
}
