import { useState } from "react";

import type { Material } from "../lib/attachments";

import { boardHasLesson, planStatusOf, sizeOnBoard } from "../lib/boardView";
import { useLessonBoardData } from "./useLessonBoard";

/**
 * The lesson beside its chat: shown once the lesson has a plan or a material, until she closes
 * it, and what the chat says of it: where the plan stands and how much there is of each material.
 */
export function useLessonPane(lessonId: string, materials: { isLoading: boolean; list: readonly Material[] }) {
  const board = useLessonBoardData(lessonId);
  const [closed, setClosed] = useState(false);
  const hasPane = boardHasLesson(board.data) || (!materials.isLoading && materials.list.length > 0);
  return {
    shown: hasPane && !closed,
    /** She closed it, so the chat's header offers it back. */
    closed: hasPane && closed,
    planStatus: planStatusOf(board.data),
    sizeOf: (contentId: string) => sizeOnBoard(board.data, contentId),
    close: () => setClosed(true),
    reopen: () => setClosed(false),
  };
}
