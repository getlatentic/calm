import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { approveLessonPlan, closeLessonPlan } from "@/features/content/api/content";
import { apiErrorDetail } from "@/shared/api/errorDetail";

import { getLessonBoard, LESSON_BOARD, lessonBoardKey } from "../api/board";
import { boardViewOf } from "../lib/boardView";

const UNDONE = "Undone from the lesson board.";

/** The lesson's board as last read; the chat refreshes it each time its agent finishes a tool. */
export const useLessonBoardData = (lessonId: string) =>
  useQuery({ queryKey: lessonBoardKey(lessonId), queryFn: () => getLessonBoard(lessonId) });

/**
 * The lesson laid out as a board, refreshed as the chat's agent works, and the teacher's own
 * actions on its plan: approving it after reading it, or undoing a change she has not kept.
 */
export function useLessonBoard(lessonId: string) {
  const queryClient = useQueryClient();
  const board = useLessonBoardData(lessonId);
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: [LESSON_BOARD] });
    void queryClient.invalidateQueries({ queryKey: ["sessionPlans"] });
    void queryClient.invalidateQueries({ queryKey: ["plan"] });
    void queryClient.invalidateQueries({ queryKey: ["content"] });
  };
  const approve = useMutation({ mutationFn: approveLessonPlan, onSuccess: refresh });
  const undo = useMutation({
    mutationFn: (versionId: string) => closeLessonPlan(versionId, UNDONE),
    onSuccess: refresh,
  });
  const failed = approve.error ?? undo.error;
  return {
    board: board.data,
    view: boardViewOf(board.data),
    failedToRead: board.isError,
    approvePlan: (versionId: string) => approve.mutate(versionId),
    approving: approve.isPending,
    undoChange: (versionId: string) => undo.mutate(versionId),
    undoing: undo.isPending,
    problem: failed ? (apiErrorDetail(failed) ?? "That did not work. Try again.") : null,
  };
}
