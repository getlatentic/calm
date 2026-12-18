import { useState } from "react";

import { LG_UP, useMediaQuery } from "@/shared/hooks/useMediaQuery";

import type { RowView } from "../lib/boardView";
import type { ToMake } from "../lib/notMade";

import { planReading, stepPage } from "../lib/boardPages";
import { useLessonBoard } from "./useLessonBoard";

/** What the board can ask of the chat beside it. */
export type BoardMaking = {
  /** The agent is busy with a message, so asking it for more would queue behind it. */
  busy: boolean;
  /** Says something to the chat's agent, as the teacher. */
  onAsk: (text: string) => void;
  /** Closes the board, giving the chat the room. */
  onClose: () => void;
  onMake: (item: ToMake) => void;
  onOpen: (contentId: string, version: number) => void;
  toMake: readonly ToMake[];
};

const UPDATE_TO_THE_PLAN = "Update the materials to the changed plan.";
const WIDE = "(min-width: 768px)";

/** The board and what the teacher is doing on it: the step shown on a phone, and the plan open for review. */
export function useLessonBoardScreen(lessonId: string, making: BoardMaking) {
  const lesson = useLessonBoard(lessonId);
  const wide = useMediaQuery(WIDE);
  // Below this the chat and the board are two tabs under the chat's header, as ChatLayout lays them out.
  const besideChat = useMediaQuery(LG_UP);
  const [reviewing, setReviewing] = useState(false);
  const [step, setStep] = useState(0);
  const plan = lesson.board?.plan ?? null;
  const versionId = plan?.version_id ?? null;
  const onPlan = (act: (versionId: string) => void) => () => {
    if (versionId !== null) {
      act(versionId);
    }
  };

  return {
    view: lesson.view,
    wide,
    besideChat,
    /** On a phone the plan's next step is a bar across the foot of the Lesson tab. */
    tabbed: !besideChat,
    pageOf: (board: Parameters<typeof stepPage>[0]) => stepPage(board, step),
    move: {
      onNext: () => setStep((at) => at + 1),
      onPrevious: () => setStep((at) => Math.max(at - 1, 0)),
      onGo: setStep,
    },
    reading: plan && planReading(plan),
    sheet: { open: reviewing, onOpenChange: setReviewing, side: wide ? ("right" as const) : ("bottom" as const) },
    openReview: () => setReviewing(true),
    approval: { approving: lesson.approving, onApprove: onPlan(lesson.approvePlan), problem: lesson.problem },
    undoChange: onPlan(lesson.undoChange),
    undoing: lesson.undoing,
    updateMaterials: () => making.onAsk(UPDATE_TO_THE_PLAN),
    problem: lesson.failedToRead ? "The lesson could not be read." : lesson.problem,
    openOf: (row: RowView) => {
      const { contentId, version } = row;
      return contentId === null || version === null ? null : () => making.onOpen(contentId, version);
    },
  };
}
