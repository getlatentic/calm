import { useState } from "react";

import type { Material } from "../lib/attachments";

import { boardHasLesson, sizeOnBoard } from "../lib/boardView";
import { paneShown } from "../lib/openChatView";
import { useLessonBoardData } from "./useLessonBoard";

/**
 * The lesson beside its chat: shown once the lesson has a plan or a material (for a stored chat,
 * from the moment it is being read), until she closes it, and what the chat says of it: where the
 * plan stands and how much there is of each material.
 */
export function useLessonPane(
  lessonId: string,
  materials: { isLoading: boolean; list: readonly Material[] },
  stored: boolean,
) {
  const board = useLessonBoardData(lessonId);
  const [closed, setClosed] = useState(false);
  const hasPane = boardHasLesson(board.data) || (!materials.isLoading && materials.list.length > 0);
  const reading = board.isLoading || materials.isLoading;
  return {
    shown: paneShown({ hasContent: hasPane, reading, stored, closed }),
    /** She closed it, so the chat's header offers it back. */
    closed: hasPane && closed,
    sizeOf: (contentId: string) => sizeOnBoard(board.data, contentId),
    close: () => setClosed(true),
    reopen: () => setClosed(false),
  };
}
