import { useState } from "react";

import type { OnBehalfItem, OnBehalfObjective, OnBehalfRequest } from "../api/onBehalf";

import { hasMarks, toMarkedWork, type WorkedQuestion, type WorkMark } from "../lib/markedWork";
import { chosenPayload, type ScoreDraft, scorePayload } from "../lib/responsePayload";

export type Mode = "chosen" | "score" | "work";

/** What the teacher has entered for one student in the open mode, and the request that sends it. */
export function useResponseEntry({
  items,
  objectives,
  questions,
  onSubmit,
}: {
  items: OnBehalfItem[];
  objectives: OnBehalfObjective[];
  onSubmit: (payload: Omit<OnBehalfRequest, "student_id">) => void;
  questions: WorkedQuestion[];
}) {
  const hasItems = items.length > 0;
  const [mode, setMode] = useState<Mode>(hasItems ? "chosen" : "score");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [scores, setScores] = useState<ScoreDraft>({});
  const [marks, setMarks] = useState<Record<string, WorkMark>>({});
  const [attachmentId, setAttachmentId] = useState<null | string>(null);

  const chosen = chosenPayload(answers);
  const scored = scorePayload(objectives, scores);
  const work = toMarkedWork(questions, marks);
  const provenance = { provenance_attachment_id: attachmentId };

  const canSaveIn: Record<Mode, boolean> = {
    chosen: chosen.length > 0,
    score: scored.length > 0,
    work: hasMarks(work),
  };
  const requestIn: Record<Mode, Omit<OnBehalfRequest, "student_id">> = {
    chosen: { answers: chosen, ...provenance },
    score: { objective_scores: scored, ...provenance },
    work: { marked_work: work, ...provenance },
  };
  const canSave = canSaveIn[mode];
  const save = () => onSubmit(requestIn[mode]);

  return {
    hasItems,
    mode,
    setMode,
    answers,
    choose: (itemId: string, option: string) => setAnswers((current) => ({ ...current, [itemId]: option })),
    scores,
    setScores,
    marks,
    mark: (questionId: string, mark: WorkMark) => setMarks((current) => ({ ...current, [questionId]: mark })),
    attachmentId,
    setAttachmentId,
    canSave,
    save,
  };
}
